'use client'
import Link from 'next/link'
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, ChevronRight, HandCoins, SlidersHorizontal, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { Btn, Empty, Loading, LoadError, Page, Panel, Avatar, Tile } from '@/components/money/kit'
import { GroupsBanner } from '@/components/money/groups/home-banner'
import { AccountIcon, EntryRow, EntryTable, useCategoryEmoji } from '@/components/money/shared'
import { CategoryBars, DailyChart, TrendChart } from '@/components/money/charts'
import { useReminders } from '@/lib/reminders'
import { AlertList } from '@/components/money/alerts'
import { monthSummary } from '@/lib/money'
import { usePrefs, useQuickAdd, type WidgetId } from '@/lib/prefs'
import { useFormat, useMoney } from '@/lib/use-money'
import { cn, localISO, monthISO } from '@/lib/utils'

export default function DashboardPage() {
  const { entries, accounts, people, data, accountBalance, personBalance, loading, error } = useMoney()
  const { widgets, monthlyBudget } = usePrefs()
  const open = useQuickAdd(s => s.open)
  const fmt = useFormat()
  const emoji = useCategoryEmoji()
  const { alerts } = useReminders()
  if (loading) return <Loading />
  if (error) return <LoadError error={error} />

  const now = new Date()
  const hour = now.getHours()
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1
  const month = monthSummary(entries)
  const total = accounts.reduce((s, a) => s + (accountBalance.get(a.id) ?? 0), 0)
  const owing = people.map(p => ({ ...p, balance: personBalance.get(p.id) ?? 0 })).filter(p => p.balance !== 0).sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance))
  const toGet = owing.filter(p => p.balance > 0).reduce((s, p) => s + p.balance, 0)
  const toPay = owing.filter(p => p.balance < 0).reduce((s, p) => s - p.balance, 0)
  const byId = new Map(data.categories.map(c => [c.id, c]))
  const left = monthlyBudget - month.spent
  const used = monthlyBudget ? Math.min(month.spent / monthlyBudget, 1) : 0

  const repeat = (e: (typeof entries)[number]) => open({ kind: e.kind as 'expense', amount: String(e.amount / 100), note: e.note, accountId: e.accountId ?? undefined, toAccountId: e.toAccountId ?? undefined, categoryId: e.categoryId })
  const trend = Array.from({ length: 6 }, (_, i) => {
    const key = monthISO(i - 5)
    const m = monthSummary(entries, key)
    return { key, label: new Date(`${key}-01T00:00`).toLocaleDateString('en-IN', { month: 'short' }), income: m.income, spent: m.spent }
  })

  const last = monthSummary(entries, monthISO(-1))
  const thisMonth = entries.filter(e => e.date.startsWith(monthISO()))
  const expenses = thisMonth.filter(e => e.kind === 'expense')
  const biggest = expenses.reduce<(typeof entries)[number] | undefined>((top, e) => !top || e.mine > top.mine ? e : top, undefined)
  const spendDays = new Set(expenses.filter(e => e.mine > 0).map(e => e.date)).size
  const saved = month.income - month.spent
  const topCategory = month.categories[0]
  const daily = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29 + i)
    const key = localISO(d)
    return { key, label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), value: entries.filter(e => e.kind === 'expense' && e.date === key).reduce((s, e) => s + e.mine, 0) }
  })
  const vsLast = (value: number, before: number) => before ? `${value >= before ? '▲' : '▼'} ${Math.abs(Math.round(((value - before) / before) * 100))}% vs last month` : 'No data for last month'

  const glance: { icon: string; label: string; value: string; hint: string; tone: string }[] = [
    { icon: '📅', label: 'Average per day', value: fmt(Math.round(month.spent / now.getDate())), hint: `over ${now.getDate()} days`, tone: 'bg-info/10' },
    { icon: '🔥', label: 'Biggest expense', value: fmt(biggest?.mine ?? 0), hint: biggest?.title ?? 'Nothing yet', tone: 'bg-negative/10' },
    { icon: '🐷', label: saved < 0 ? 'Overspent' : 'Saved', value: fmt(Math.abs(saved)), hint: month.income ? `${Math.round((saved / month.income) * 100)}% of income` : 'No income yet', tone: 'bg-positive/10' },
    { icon: '🏷️', label: 'Top category', value: topCategory ? byId.get(topCategory.id!)?.name ?? 'Uncategorised' : '—', hint: topCategory ? fmt(topCategory.value) : 'Nothing yet', tone: 'bg-due/10' },
    { icon: '🧾', label: 'Entries', value: String(thisMonth.length), hint: 'this month', tone: 'bg-accent' },
    { icon: '🌱', label: 'No-spend days', value: String(now.getDate() - spendDays), hint: `out of ${now.getDate()}`, tone: 'bg-positive/10' },
  ]

  const panels: Record<WidgetId, React.ReactNode> = {
    insights: (
      <Panel title="This month at a glance">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {glance.map(g => (
            <div key={g.label} className={cn('min-w-0 rounded-xl px-2.5 py-2', g.tone)}>
              <p className="truncate text-xs text-muted-foreground">{g.icon} {g.label}</p>
              <p className="tnum truncate text-lg font-extrabold">{g.value}</p>
              <p className="truncate text-xs text-muted-foreground">{g.hint}</p>
            </div>
          ))}
        </div>
      </Panel>
    ),
    daily: <Panel title="Daily spending" className="flex flex-col [&>div:last-child]:flex-1"><DailyChart days={daily} /></Panel>,
    trend: <Panel title="Last 6 months"><TrendChart months={trend} /></Panel>,
    budget: (
      <Panel title="Monthly budget" action={<Link href="/settings" className="text-xs font-semibold text-primary">{monthlyBudget ? 'Change' : 'Set budget'}</Link>}>
        {monthlyBudget ? (
          <>
            <p className={cn('tnum text-xl font-extrabold', left < 0 && 'text-negative')}>{fmt(Math.abs(left))} <span className="text-sm font-semibold text-muted-foreground">{left < 0 ? 'over budget' : 'left'}</span></p>
            <div role="meter" aria-label="Budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(used * 100)} className="my-1.5 h-2 overflow-hidden rounded-full bg-muted">
              <div className={cn('h-full rounded-full', left < 0 ? 'bg-negative' : used > 0.8 ? 'bg-warning' : 'bg-primary')} style={{ width: `${used * 100}%` }} />
            </div>
            <p className="text-sm text-muted-foreground">
              {left < 0 ? `⚠️ You've spent ${fmt(month.spent)} of ${fmt(monthlyBudget)}.` : `You can spend ${fmt(Math.floor(left / daysLeft))} a day for the next ${daysLeft} day${daysLeft > 1 ? 's' : ''}.`}
            </p>
          </>
        ) : <p className="text-sm text-muted-foreground">Set a monthly limit to see how much you can safely spend each day.</p>}
      </Panel>
    ),
    accounts: (
      <Panel title="Accounts" action={<Link href="/accounts" className="text-xs font-semibold text-primary">Manage</Link>}>
        {accounts.length === 0 ? <Empty icon="🏦" title="No accounts yet" action={<Link href="/accounts"><Btn>Add account</Btn></Link>} /> : (
          <ul className="space-y-1">
            {accounts.map(a => (
              <li key={a.id} className="flex items-center gap-2.5 py-1">
                <Tile><AccountIcon type={a.type} /></Tile>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{a.name}</span>
                <span className={cn('tnum text-sm font-bold', (accountBalance.get(a.id) ?? 0) < 0 && 'text-negative')}>{fmt(accountBalance.get(a.id) ?? 0)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    ),
    spending: (
      <Panel title="Where your money went" action={<Link href="/reports" className="text-xs font-semibold text-primary">Reports</Link>}>
        {month.categories.length === 0
          ? <p className="py-2 text-sm text-muted-foreground">Nothing spent yet this month.</p>
          : <CategoryBars total={month.spent} rows={month.categories.slice(0, 10).map(c => { const cat = byId.get(c.id!); return { key: c.id ?? 0, label: cat?.name ?? 'Uncategorised', emoji: emoji(cat), value: c.value } })} />}
      </Panel>
    ),
    people: (
      <Panel title="People" action={<Link href="/people" className="text-xs font-semibold text-primary">View all</Link>}>
        {owing.length === 0 ? <p className="py-2 text-sm text-muted-foreground">All settled up 🎉</p> : owing.slice(0, 10).map(p => (
          <Link key={p.id} href={`/people/${p.id}`} className="-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-muted">
            <Avatar name={p.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{p.name}</span>
              <span className="block text-xs text-muted-foreground">{p.balance > 0 ? 'owes you' : 'you owe'}</span>
            </span>
            <span className={cn('tnum text-sm font-bold', p.balance > 0 ? 'text-info' : 'text-due')}>{fmt(Math.abs(p.balance))}</span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        ))}
      </Panel>
    ),
    recent: (
      <Panel title="Recent" action={<Link href="/activity" className="text-xs font-semibold text-primary">See all</Link>}>
        {entries.length === 0
          ? <Empty icon="✨" title="Add your first entry" hint="Tap the button, type an amount and save. That's it." action={<Btn onClick={() => open()}>Add entry</Btn>} />
          : <>
              <div className="divide-y md:hidden">
                {entries.slice(0, 7).map(e => <EntryRow key={e.key} entry={e} emoji={emoji(byId.get(e.categoryId!))} onClick={e.kind === 'settlement' || e.kind === 'gain' || e.source === 'group' ? undefined : () => repeat(e)} />)}
              </div>
              <div className="hidden md:block">
                <EntryTable entries={entries.slice(0, 25)} categories={byId} emoji={emoji} onPick={e => { if (e.kind !== 'settlement' && e.kind !== 'gain' && e.source !== 'group') repeat(e) }} />
              </div>
            </>}
      </Panel>
    ),
  }

  const shown = widgets.filter(w => w.on)
  // Desktop columns out of 12
  const span: Record<WidgetId, string> = {
    insights: 'xl:col-span-12', daily: 'xl:col-span-8', trend: 'xl:col-span-4', recent: 'md:col-span-2 xl:col-span-8',
    spending: 'xl:col-span-4', budget: 'xl:col-span-4', accounts: 'xl:col-span-4', people: 'xl:col-span-4',
  }
  const stats = [
    { label: 'Total balance', value: total, hint: `${accounts.length} account${accounts.length === 1 ? '' : 's'}`, icon: Wallet, tone: '', href: '/accounts' },
    { label: 'Income', value: month.income, hint: vsLast(month.income, last.income), icon: TrendingUp, tone: 'text-positive bg-positive/10', href: '/activity' },
    { label: 'Spent', value: month.spent, hint: vsLast(month.spent, last.spent), icon: TrendingDown, tone: 'text-negative bg-negative/10', href: '/reports' },
    { label: 'To collect', value: toGet, hint: `from ${owing.filter(p => p.balance > 0).length} people`, icon: HandCoins, tone: 'text-info bg-info/10', href: '/people' },
    { label: 'To pay', value: toPay, hint: `to ${owing.filter(p => p.balance < 0).length} people`, icon: ArrowUpRight, tone: 'text-due bg-due/10', href: '/people' },
  ]
  const actions = [['expense', 'Expense', ArrowUpRight, 'bg-negative/10 text-negative'], ['income', 'Income', ArrowDownLeft, 'bg-positive/10 text-positive'], ['transfer', 'Transfer', ArrowLeftRight, 'bg-info/10 text-info'], ['lend', 'Give / Take', HandCoins, 'bg-due/10 text-due']] as const

  return (
    <Page
      title={hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}
      subtitle={now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
      action={
        <div className="flex items-center gap-2">
          {actions.map(([kind, label, Icon, tone]) => <Btn key={kind} variant="soft" className={cn('hidden md:inline-flex', tone)} onClick={() => open({ kind })}><Icon />{label}</Btn>)}
          <Link href="/settings#home" aria-label="Customise home" title="Customise home" className="rounded-full p-2 text-muted-foreground hover:bg-muted"><SlidersHorizontal className="size-5" /></Link>
        </div>
      }
    >
      {alerts.length > 0 && (
        <Panel title="Needs your attention" action={<Link href="/reminders" className="text-xs font-semibold text-primary">All reminders</Link>}>
          <AlertList alerts={alerts.slice(0, 4)} />
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-5">
        {stats.map((s, i) => (
          <Link key={s.label} href={s.href} data-ui={i === 0 ? 'hero' : 'panel'} className={cn('min-w-0 rounded-2xl border p-3 transition active:scale-[0.98] md:rounded-xl', i === 0
            ? 'col-span-2 border-transparent bg-linear-to-br from-(--hero-from) to-(--hero-to) text-white md:col-span-4 xl:col-span-1'
            : 'bg-card md:col-span-1 hover:border-ring')}>
            <span className="flex items-center justify-between gap-2">
              <span className={cn('text-xs font-semibold', i === 0 ? 'text-white/80' : 'text-muted-foreground')}>{s.label}</span>
              <span className={cn('flex size-7 items-center justify-center rounded-lg', i === 0 ? 'bg-white/15' : s.tone)}><s.icon className="size-4" /></span>
            </span>
            <span className={cn('tnum block truncate font-extrabold tracking-tight', i === 0 ? 'text-3xl' : cn('text-xl', s.tone.split(' ')[0]))}>{fmt(s.value)}</span>
            <span className={cn('block truncate text-xs', i === 0 ? 'text-white/70' : 'text-muted-foreground')}>{s.hint}</span>
          </Link>
        ))}
      </div>

      <GroupsBanner />

      <div className="grid grid-cols-4 gap-2 md:hidden">
        {actions.map(([kind, label, Icon, tone]) => (
          <Btn key={kind} variant="soft" className={cn('h-auto flex-col gap-1 py-2 text-xs', tone)} onClick={() => open({ kind })}><Icon />{label}</Btn>
        ))}
      </div>

      <div className="grid grid-flow-row-dense gap-3 md:grid-cols-2 xl:grid-cols-12">
        {shown.map(w => (
          <div key={w.id} className={cn('min-w-0 [&>section]:h-full', w.id === 'insights' && 'md:col-span-2', span[w.id])}>{panels[w.id]}</div>
        ))}
      </div>
    </Page>
  )
}
