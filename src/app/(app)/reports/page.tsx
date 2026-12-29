'use client'
import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Loading, LoadError, Page, Panel } from '@/components/money/kit'
import { CategoryBars, TrendChart } from '@/components/money/charts'
import { ExportReport } from '@/components/money/export-report'
import { InvestmentSummary } from '@/components/money/investment-summary'
import { EntryRow, useCategoryEmoji } from '@/components/money/shared'
import { monthSummary } from '@/lib/money'
import { useFormat, useMoney } from '@/lib/use-money'
import { monthISO } from '@/lib/utils'

const monthName = (m: string, style: 'long' | 'short') => new Date(`${m}-01T00:00`).toLocaleDateString('en-IN', { month: style, year: style === 'long' ? 'numeric' : '2-digit' })

export default function ReportsPage() {
  const { entries, data, loading, error } = useMoney()
  const fmt = useFormat()
  const emoji = useCategoryEmoji()
  const [offset, setOffset] = useState(0)
  if (loading) return <Loading />
  if (error) return <LoadError error={error} />

  const month = monthISO(offset)
  const now = monthSummary(entries, month)
  const before = monthSummary(entries, monthISO(offset - 1))
  const trend = Array.from({ length: 6 }, (_, i) => {
    const key = monthISO(offset - 5 + i)
    const s = monthSummary(entries, key)
    return { key, label: monthName(key, 'short'), income: s.income, spent: s.spent }
  })
  const byId = new Map(data.categories.map(c => [c.id, c]))
  const biggest = entries.filter(e => e.kind === 'expense' && e.date.startsWith(month)).sort((a, b) => b.mine - a.mine).slice(0, 10)
  const change = before.spent ? Math.round(((now.spent - before.spent) / before.spent) * 100) : null
  const saved = now.income - now.spent
  const top = now.categories[0]

  const insights = [
    change !== null && now.spent > 0 && (change > 0 ? `📈 You spent ${change}% more than ${offset === 0 ? 'last month so far' : 'the month before'}.` : `📉 You spent ${-change}% less than the month before. Nice.`),
    now.income > 0 && (saved >= 0 ? `🐷 You kept ${Math.round((saved / now.income) * 100)}% of what you earned.` : `⚠️ You spent ${fmt(-saved)} more than you earned.`),
    top && `${emoji(byId.get(top.id!))} ${byId.get(top.id!)?.name ?? 'Uncategorised'} was your biggest cost: ${fmt(top.value)}.`,
  ].filter(Boolean) as string[]

  const arrow = 'rounded-lg border bg-card p-2 hover:bg-muted disabled:opacity-40'

  return (
    <Page title="Reports" subtitle={monthName(month, 'long')} action={
      <div className="flex gap-1">
        <ExportReport end={month} />
        <button type="button" aria-label="Previous month" className={arrow} onClick={() => setOffset(offset - 1)}><ChevronLeft className="size-4" /></button>
        <button type="button" aria-label="Next month" className={arrow} disabled={offset === 0} onClick={() => setOffset(offset + 1)}><ChevronRight className="size-4" /></button>
      </div>
    }>
      <div className="grid grid-cols-3 gap-2">
        {[['Income', now.income], ['Spent', now.spent], [saved < 0 ? 'Overspent' : 'Saved', Math.abs(saved)]].map(([label, value]) => (
          <Panel key={label as string}><p className="text-xs font-semibold text-muted-foreground">{label}</p><p className={`tnum text-base font-extrabold break-words md:text-xl ${label === 'Spent' || label === 'Overspent' ? 'text-negative' : label === 'Income' ? 'text-positive' : 'text-info'}`}>{fmt(value as number)}</p></Panel>
        ))}
      </div>
      <InvestmentSummary month={month} />
      {insights.length > 0 && <Panel title="What stands out"><ul className="space-y-1.5 text-sm">{insights.map(i => <li key={i}>{i}</li>)}</ul></Panel>}
      <div className="grid items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        <Panel title="Spending by category">
          {now.categories.length === 0
            ? <p className="py-6 text-sm text-muted-foreground">No spending recorded this month.</p>
            : <CategoryBars total={now.spent} rows={now.categories.map(c => { const cat = byId.get(c.id!); return { key: c.id ?? 0, label: cat?.name ?? 'Uncategorised', emoji: emoji(cat), value: c.value } })} />}
        </Panel>
        <Panel title="Last 6 months"><TrendChart months={trend} /></Panel>
        <Panel title="Biggest expenses">
          {biggest.length === 0 && <p className="py-2 text-sm text-muted-foreground">No spending recorded this month.</p>}
          <div className="divide-y">{biggest.map(e => <EntryRow key={e.key} entry={e} emoji={emoji(byId.get(e.categoryId!))} />)}</div>
        </Panel>
      </div>
    </Page>
  )
}
