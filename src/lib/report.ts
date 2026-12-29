import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces'
import { accountBalances, investmentReturns, personBalances, splitBalances, type Entry, type MoneyData, buildEntries } from '@/lib/money'
import { formatPaise, localISO, todayISO } from '@/lib/utils'

export interface ReportOptions {
  end: string // last month covered, yyyy-mm
  months: number | null // null: everything recorded
  budget: number // paise per month, 0 = not set
}

// Fixed order, checked for colour-blind separation on white. Every slice is also named with its value.
const COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948']
const OTHER = '#9a9891'

const money = (p: number) => (p < 0 ? '−' : '') + formatPaise(p)
const pct = (part: number, whole: number) => whole ? Math.round((part / whole) * 100) : 0
const sum = <T,>(list: T[], value: (x: T) => number) => list.reduce((s, x) => s + value(x), 0)

const date = (iso: string) => new Date(`${iso}T00:00`)
const shiftMonth = (month: string, by: number) => { const d = date(`${month}-01`); d.setMonth(d.getMonth() + by); return localISO(d).slice(0, 7) }
const lastDay = (month: string) => { const d = date(`${month}-01`); d.setMonth(d.getMonth() + 1, 0); return localISO(d) }
const nice = (iso: string) => date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const monthLabel = (m: string) => date(`${m}-01`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })

function group<T>(list: T[], key: (x: T) => string, value: (x: T) => number) {
  const map = new Map<string, { total: number; count: number }>()
  list.forEach(x => {
    const g = map.get(key(x)) ?? { total: 0, count: 0 }
    g.total += value(x); g.count++
    map.set(key(x), g)
  })
  return [...map].map(([name, g]) => ({ name, ...g })).sort((a, b) => b.total - a.total)
}

const INK = '#1f1b33'
const MUTED = '#666279'
const LINE = '#e3e1ee'
const BRAND = '#4b2fd0'
const WIDTH = 515 // A4 minus the side margins, in points

const heading = (text: string): Content => ({ text, fontSize: 13, bold: true, color: BRAND, margin: [0, 0, 0, 6] })

/** A section that always stays on one page. Only for content of a known, small height. */
const block = (title: string, ...body: Content[]): Content => ({ unbreakable: true, margin: [0, 16, 0, 0], stack: [heading(title), ...body] })

/** A table that may run over pages: its title and column names repeat, and rows never split. */
function table(title: string, head: string[], rows: TableCell[][], widths: (string | number)[], empty = 'Nothing recorded in this period.'): Content {
  if (!rows.length) return block(title, { text: empty, color: MUTED })
  const align = (i: number) => i ? 'right' as const : 'left' as const
  return {
    // A short table moves to the next page whole. A long one cannot fit, so it runs on with its headings repeated.
    unbreakable: rows.length <= 25,
    margin: [0, 16, 0, 0],
    table: {
      widths, headerRows: 2, keepWithHeaderRows: 1, dontBreakRows: true,
      body: [
        [{ text: title, fontSize: 13, bold: true, color: BRAND, colSpan: head.length, margin: [0, 0, 0, 2] }, ...head.slice(1).map(() => ({ text: '' }))],
        head.map((h, i) => ({ text: h, fontSize: 8.5, bold: true, color: MUTED, alignment: align(i) })),
        ...rows.map(r => r.map((c, i) => typeof c === 'string' ? { text: c, alignment: align(i) } : c)),
      ],
    },
    layout: {
      hLineWidth: i => i > 1 ? 0.5 : 0, vLineWidth: () => 0, hLineColor: () => LINE,
      paddingLeft: i => i ? 6 : 0, paddingRight: (i, node) => i === node.table.widths!.length - 1 ? 0 : 6,
      paddingTop: () => 4, paddingBottom: () => 4,
    },
  }
}

/** Horizontal bars, one hue: the length is the amount and every row is labelled. */
function bars(title: string, rows: { name: string; total: number; note?: string }[], intro?: string): Content {
  const max = Math.max(...rows.map(r => r.total), 1)
  const bar = (value: number): TableCell => ({
    canvas: [
      { type: 'rect', x: 0, y: 3, w: 250, h: 7, r: 2, color: '#eeecf6' },
      ...(value ? [{ type: 'rect' as const, x: 0, y: 3, w: Math.max((value / max) * 250, 2), h: 7, r: 2, color: COLORS[0] }] : []),
    ],
  })
  const list: Content = rows.length ? {
    table: {
      widths: [120, 250, '*'], dontBreakRows: true,
      body: rows.map(r => [{ text: r.name }, bar(r.total), { text: `${money(r.total)}${r.note ? `  (${r.note})` : ''}`, alignment: 'right' as const }]),
    },
    layout: 'noBorders',
  } : { text: 'Nothing recorded in this period.', color: MUTED }
  const body: Content[] = [...(intro ? [{ text: intro, color: MUTED, margin: [0, 0, 0, 4] as [number, number, number, number] }] : []), list]
  // Only a long list of accounts or income sources may run onto the next page
  return rows.length <= 25 ? block(title, ...body) : { margin: [0, 16, 0, 0], stack: [heading(title), ...body] }
}

const dot = (color: string, text: string): Content => ({ columnGap: 0, columns: [{ width: 14, canvas: [{ type: 'rect', x: 0, y: 2, w: 8, h: 8, r: 2, color }] }, { width: '*', text }] })

function donut(slices: { total: number; color: string }[], total: number): string {
  const point = (share: number, r: number) => `${(100 + r * Math.sin(share * 2 * Math.PI)).toFixed(3)} ${(100 - r * Math.cos(share * 2 * Math.PI)).toFixed(3)}`
  let done = 0
  const arcs = slices.map(s => {
    // a single full circle cannot be drawn as one arc, so stop just short of it
    const a = done, b = done + Math.min(s.total / total, 0.9999)
    done = b
    const large = b - a > 0.5 ? 1 : 0
    return `<path d="M${point(a, 95)}A95 95 0 ${large} 1 ${point(b, 95)}L${point(b, 60)}A60 60 0 ${large} 0 ${point(a, 60)}Z" fill="${s.color}" stroke="#ffffff" stroke-width="1.5"/>`
  }).join('')
  return `<svg viewBox="0 0 200 200">${arcs}</svg>`
}

function trend(months: { key: string; income: number; spent: number }[]): string {
  const max = Math.max(...months.flatMap(m => [m.income, m.spent]), 1)
  const slot = WIDTH / months.length
  const width = Math.min(slot * 0.34, 22)
  const column = (x: number, value: number, color: string) => {
    const h = (value / max) * 110
    return h ? `<rect x="${x}" y="${112 - h}" width="${width}" height="${h}" fill="${color}"/>` : ''
  }
  const every = Math.ceil(months.length / 12)
  return `<svg width="${WIDTH}" height="128" viewBox="0 0 ${WIDTH} 128"><line x1="0" x2="${WIDTH}" y1="112.5" y2="112.5" stroke="#d8d6cf"/>${months.map((m, i) => {
    const mid = i * slot + slot / 2
    return column(mid - width - 1, m.income, COLORS[0]) + column(mid + 1, m.spent, COLORS[1]) +
      (i % every === 0 ? `<text x="${mid}" y="124" text-anchor="middle" font-family="Roboto" font-size="8" fill="${MUTED}">${monthLabel(m.key)}</text>` : '')
  }).join('')}</svg>`
}

export function buildReport(data: MoneyData, { end, months, budget }: ReportOptions): TDocumentDefinitions {
  const entries = buildEntries(data)
  const today = todayISO()
  const first = entries.reduce((min, e) => e.date < min ? e.date : min, today).slice(0, 7)
  const start = months ? shiftMonth(end, 1 - months) : first < end ? first : end
  const from = `${start}-01`
  const to = lastDay(end) < today ? lastDay(end) : today
  const between = (a: string, b: string) => entries.filter(e => e.date >= a && e.date <= b)

  const period = between(from, to)
  const expenses = period.filter(e => e.kind === 'expense')
  const incomes = period.filter(e => e.kind === 'income')
  const spent = sum(expenses, e => e.mine)
  const income = sum(incomes, e => e.amount)
  const saved = income - spent
  const days = Math.max(Math.round((date(to).getTime() - date(from).getTime()) / 864e5) + 1, 1)

  // Compare with the period just before, cut at the same point if this one is still running
  const monthCount = (Number(end.slice(0, 4)) - Number(start.slice(0, 4))) * 12 + Number(end.slice(5)) - Number(start.slice(5)) + 1
  const prevEnd = shiftMonth(start, -1)
  const prevTo = to < lastDay(end) ? `${prevEnd}-${to.slice(8)}` : lastDay(prevEnd)
  const previous = months ? between(`${shiftMonth(start, -monthCount)}-01`, prevTo) : []
  const prevExpenses = previous.filter(e => e.kind === 'expense')
  const prevSpent = sum(prevExpenses, e => e.mine)
  const prevIncome = sum(previous.filter(e => e.kind === 'income'), e => e.amount)
  const change = (now: number, before: number) => !before ? 'No earlier data' : `${now >= before ? 'Up' : 'Down'} ${Math.abs(pct(now - before, before))}% vs previous`

  const categoryName = new Map(data.categories.map(c => [c.id, c.name]))
  const category = (e: Entry) => categoryName.get(e.categoryId!) ?? 'Uncategorised'
  const mine = expenses.filter(e => e.mine > 0)
  const byCategory = group(mine, category, e => e.mine)
  const prevByCategory = new Map(group(prevExpenses, category, e => e.mine).map(c => [c.name, c.total]))
  const slices = byCategory.slice(0, 8).map((c, i) => ({ name: c.name, total: c.total, color: COLORS[i] }))
  if (byCategory.length > 8) slices.push({ name: 'Everything else', total: sum(byCategory.slice(8), c => c.total), color: OTHER })

  const monthly = Array.from({ length: monthCount }, (_, i) => {
    const key = shiftMonth(start, i)
    const inMonth = period.filter(e => e.date.startsWith(key))
    return { key, income: sum(inMonth.filter(e => e.kind === 'income'), e => e.amount), spent: sum(inMonth.filter(e => e.kind === 'expense'), e => e.mine) }
  })

  const accountName = new Map(data.accounts.map(a => [a.id, a.name]))
  const account = (e: Entry) => accountName.get(e.accountId!) ?? 'No account'
  const balances = accountBalances(data)
  const people = personBalances(data)
  const invests = data.accounts.some(a => a.type === 'investment')
  const returns = investmentReturns(entries, from, to)
  const owed = data.people.map(p => ({ name: p.name, value: people.get(p.id) ?? 0 })).filter(p => p.value !== 0).sort((a, b) => b.value - a.value)

  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const byWeekday = weekdays.map((name, i) => ({ name, total: sum(mine.filter(e => date(e.date).getDay() === i), e => e.mine) }))
  const byDay = group(mine, e => e.date, e => e.mine)
  const repeats = group(mine.filter(e => e.note.trim()), e => e.note.trim().toLowerCase(), e => e.mine).filter(g => g.count > 1).slice(0, 8)
  const biggest = [...mine].sort((a, b) => b.mine - a.mine).slice(0, 10)

  const top3 = sum(byCategory.slice(0, 3), c => c.total)
  const weekend = byWeekday[0].total + byWeekday[6].total
  const small = mine.filter(e => e.mine < 20000)
  const rise = byCategory.map(c => ({ name: c.name, up: c.total - (prevByCategory.get(c.name) ?? 0) })).filter(c => c.up > 0).sort((a, b) => b.up - a.up)[0]
  const insights = [
    byCategory[0] && `${byCategory[0].name} takes the largest share: ${money(byCategory[0].total)}, which is ${pct(byCategory[0].total, spent)}% of your spending.`,
    byCategory.length > 3 && `Your top three categories make up ${pct(top3, spent)}% of everything you spent.`,
    previous.length && rise && `The biggest increase is in ${rise.name}: ${money(rise.up)} more than the previous period.`,
    income > 0 && (saved >= 0 ? `You kept ${pct(saved, income)}% of what you earned.` : `You spent ${money(-saved)} more than you earned.`),
    weekend > 0 && `Weekends account for ${pct(weekend, spent)}% of spending.`,
    small.length > 4 && `${small.length} purchases under ₹200 add up to ${money(sum(small, e => e.mine))}.`,
    byDay[0] && `Your costliest day was ${nice(byDay[0].name)}, at ${money(byDay[0].total)}.`,
    budget > 0 && `You stayed within your ${money(budget)} monthly budget in ${monthly.filter(m => m.spent <= budget).length} of ${monthly.length} months.`,
  ].filter(Boolean) as string[]

  const stat = (label: string, value: string, note = ''): TableCell => ({ fillColor: '#f4f3fa', stack: [{ text: label, fontSize: 8.5, color: MUTED }, { text: value, fontSize: 14, bold: true, margin: [0, 2, 0, 2] }, { text: note || ' ', fontSize: 8, color: MUTED }] })
  const active = data.accounts.filter(a => !a.archived)
  const range = `${nice(from)} to ${nice(to)}`

  return {
    pageSize: 'A4',
    pageMargins: [40, 44, 40, 52],
    info: { title: `Kanakupaaru money report, ${range}` },
    defaultStyle: { fontSize: 9.5, color: INK },
    footer: (page, pages) => ({ margin: [40, 20, 40, 0], fontSize: 8, color: MUTED, columns: [`Kanakupaaru · ${range}`, { text: `Page ${page} of ${pages}`, alignment: 'right' }] }),
    content: [
      { text: 'Where your money goes', fontSize: 22, bold: true },
      { text: `${range} · generated ${nice(today)}`, color: MUTED, margin: [0, 2, 0, 12] },
      {
        table: { widths: ['*', '*', '*', '*'], body: [[
          stat('Income', money(income), previous.length ? change(income, prevIncome) : ''),
          stat('Spent (your share)', money(spent), previous.length ? change(spent, prevSpent) : ''),
          stat(saved < 0 ? 'Overspent' : 'Saved', money(Math.abs(saved)), income ? `${pct(saved, income)}% of income` : ''),
          stat('Average per day', money(Math.round(spent / days)), `${mine.length} expenses, ${days} days`),
        ]] },
        layout: { hLineWidth: () => 0, vLineWidth: i => i > 0 && i < 4 ? 6 : 0, vLineColor: () => '#ffffff', paddingLeft: () => 8, paddingRight: () => 8, paddingTop: () => 7, paddingBottom: () => 5 },
      },
      ...(insights.length ? [block('What the numbers say', { ul: insights, lineHeight: 1.25 })] : []),
      block('Where it went', spent ? {
        columns: [
          { width: 150, stack: [{ svg: donut(slices, spent), width: 150 }, { text: `${money(spent)} spent`, bold: true, alignment: 'center', margin: [0, 6, 0, 0] }] },
          { width: '*', table: { widths: ['*', 'auto', 32], body: slices.map(s => [dot(s.color, s.name), { text: money(s.total), alignment: 'right' }, { text: `${pct(s.total, spent)}%`, alignment: 'right' }]) }, layout: { hLineWidth: (i, node) => i && i < node.table.body.length ? 0.5 : 0, vLineWidth: () => 0, hLineColor: () => LINE, paddingTop: () => 3, paddingBottom: () => 3 } },
        ],
        columnGap: 24,
      } : { text: 'No spending recorded in this period.', color: MUTED }),
      table('Category details', ['Category', 'Total', 'Entries', 'Average', 'Per month', 'Vs previous'], byCategory.map(c => {
        const before = prevByCategory.get(c.name)
        return [c.name, money(c.total), String(c.count), money(Math.round(c.total / c.count)), money(Math.round(c.total / monthly.length)), before ? `${c.total >= before ? '+' : '−'}${Math.abs(pct(c.total - before, before))}%` : '–']
      }), ['*', 'auto', 'auto', 'auto', 'auto', 'auto']),
      block('Income and spending by month',
        { columns: [{ width: 60, stack: [dot(COLORS[0], 'Income')] }, { width: 60, stack: [dot(COLORS[1], 'Spent')] }], margin: [0, 0, 0, 6] },
        { svg: trend(monthly) }),
      table('Month by month', ['Month', 'Income', 'Spent', 'Net'], monthly.map(m => [monthLabel(m.key), money(m.income), money(m.spent), money(m.income - m.spent)]), ['*', 110, 110, 110]),
      bars('Where income came from', group(incomes, category, e => e.amount).map(g => ({ ...g, note: `${pct(g.total, income)}%` }))),
      bars('Paid from which account', group(expenses, account, e => e.amount), "Full amounts paid out, including other people's shares of split bills."),
      bars('Spending by day of week', byWeekday),
      table('Biggest expenses', ['What', 'Date', 'Category', 'Your share'], biggest.map(e => [e.title, nice(e.date), category(e), money(e.mine)]), ['*', 70, 110, 80]),
      table('Habits that repeat', ['Note', 'Times', 'Total', 'Average'], repeats.map(r => [r.name, String(r.count), money(r.total), money(Math.round(r.total / r.count))]), ['*', 60, 90, 90], 'No note appears more than once in this period.'),
      ...(invests ? [block('Investments', { text: `${returns < 0 ? 'Loss' : 'Gain'} recorded in this period: ${money(Math.abs(returns))}. Gains and losses are not counted as income or spending.` })] : []),
      table('Money you hold now', ['Account', 'Balance'], [
        ...active.map(a => [a.name, money(balances.get(a.id) ?? 0)]),
        [{ text: 'Total', bold: true }, { text: money(sum(active, a => balances.get(a.id) ?? 0)), bold: true, alignment: 'right' }],
        ...(invests ? Object.entries(splitBalances(active, balances)).map(([key, value]) => [key === 'invested' ? 'Invested' : 'Spendable', money(value)]) : []),
      ], ['*', 120]),
      table('Money with people now', ['Person', 'Owes you', 'You owe'], owed.map(p => [p.name, p.value > 0 ? money(p.value) : '–', p.value < 0 ? money(-p.value) : '–']), ['*', 110, 110], 'Nobody owes anything right now.'),
    ],
  }
}
