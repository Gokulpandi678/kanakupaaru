'use client'
import { useState } from 'react'
import { ArrowUpRight, BarChart3, Bell, HandCoins, Home, List, RotateCcw, TrendingDown, TrendingUp, Users, UsersRound, Wallet } from 'lucide-react'
import { CategoryBars, DailyChart, TrendChart } from '@/components/money/charts'
import { Avatar, Btn, Chip, Panel } from '@/components/money/kit'
import { Face, FaceStack } from '@/components/money/groups/bits'
import { Logo } from '@/components/money/logo'
import { EntryRow, EntryTable } from '@/components/money/shared'
import type { Entry } from '@/lib/money'
import { cn, formatPaise } from '@/lib/utils'

/*
 * The product screens with made-up data. They are built from the same components as the
 * app itself, so what a visitor sees is what they get. No clock reads: the page is prerendered.
 */

const CATEGORIES = new Map([
  [1, { id: 1, name: 'Rent' }], [2, { id: 2, name: 'Food' }], [3, { id: 3, name: 'Groceries' }],
  [4, { id: 4, name: 'Transport' }], [5, { id: 5, name: 'Bills' }], [6, { id: 6, name: 'Salary' }],
])
const EMOJI: Record<number, string> = { 1: '🏠', 2: '🍔', 3: '🛒', 4: '🚕', 5: '💡', 6: '💼' }
const emoji = (c?: { id: number }) => (c ? EMOJI[c.id] : '🧾')

function entry(id: number, kind: Entry['kind'], date: string, title: string, subtitle: string, rupees: number, categoryId: number | null, mine = kind === 'expense' ? rupees : 0): Entry {
  return { key: `d${id}`, id, source: 'transaction', kind, date, created: date, title, subtitle, amount: rupees * 100, mine: mine * 100, accountId: null, toAccountId: null, categoryId, note: '' }
}

const ENTRIES: Entry[] = [
  entry(1, 'expense', '2026-06-18', 'Dinner at Murugan Idli', 'Food · UPI · split with Arun, Priya', 1260, 2, 420),
  entry(2, 'expense', '2026-06-17', 'Weekly vegetables', 'Groceries · Cash', 640, 3),
  entry(3, 'settlement', '2026-06-16', 'Priya gave you', 'UPI', 900, null),
  entry(4, 'expense', '2026-06-14', 'Electricity bill', 'Bills · Bank', 1840, 5),
  entry(5, 'transfer', '2026-06-10', 'Cash withdrawal', 'Bank → Cash', 3000, null),
  entry(6, 'expense', '2026-06-03', 'June rent', 'Rent · Bank', 14000, 1),
  entry(7, 'income', '2026-06-01', 'Salary', 'Salary · Bank', 68000, 6),
]

const QUICK = [
  { label: '☕ Coffee ₹120', title: 'Filter coffee', rupees: 120, categoryId: 2 },
  { label: '🚕 Cab ₹240', title: 'Cab to office', rupees: 240, categoryId: 4 },
  { label: '🛒 Groceries ₹850', title: 'Groceries', rupees: 850, categoryId: 3 },
]

const SPENT: [number, number][] = [[1, 14000], [2, 4280], [3, 3150], [5, 2640], [4, 1530]]
const BUDGET = 3200000
const BALANCE = 8452000

const DAILY = [320, 0, 780, 450, 1200, 0, 260, 540, 0, 890, 310, 2100, 420, 0, 14000, 360, 720, 0, 480, 650, 1840, 0, 290, 910, 370, 0, 1500, 640, 420, 380]
  .map((v, i) => ({ key: String(i), label: i < 11 ? `${20 + i} May` : `${i - 10} Jun`, value: v * 100 }))

const TREND = ([['Jan', 62, 41], ['Feb', 62, 38], ['Mar', 71, 52], ['Apr', 68, 36], ['May', 68, 44], ['Jun', 68, 25.6]] as const)
  .map(([label, income, spent]) => ({ key: label, label, income: income * 100000, spent: spent * 100000 }))

const PEOPLE = [['Arun Kumar', 224000], ['Priya Raman', 42000], ['Karthik S', -115000], ['Divya M', 0]] as const

// A trip for three, each owing a third of ₹8,400
const GROUP = [{ id: 0, display_name: 'You' }, { id: 1, display_name: 'Arun' }, { id: 2, display_name: 'Priya' }]
const GROUP_EXPENSES = [[0, 'Hotel', 600000], [1, 'Dinner by the beach', 150000], [2, 'Airport cab', 90000]] as const
const GROUP_DEBTS = [[2, 190000], [1, 130000]] as const

const SCREENS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'activity', label: 'Activity', icon: List },
  { id: 'people', label: 'People', icon: Users },
  { id: 'groups', label: 'Groups', icon: UsersRound },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
] as const
type Screen = (typeof SCREENS)[number]['id']

function Stat({ label, value, hint, icon: Icon, hero }: { label: string; value: number; hint: string; icon: typeof Wallet; hero?: boolean }) {
  return (
    <div data-ui={hero ? 'hero' : 'panel'} className={cn('min-w-0 rounded-xl border p-3', hero ? 'border-transparent bg-linear-to-br from-(--hero-from) to-(--hero-to) text-white' : 'bg-card')}>
      <span className={cn('flex items-center justify-between gap-2 text-xs font-semibold', hero ? 'text-white/80' : 'text-muted-foreground')}>{label}<Icon className="size-4" /></span>
      <span className="tnum block truncate text-xl font-extrabold tracking-tight">{formatPaise(value)}</span>
      <span className={cn('block truncate text-xs', hero ? 'text-white/70' : 'text-muted-foreground')}>{hint}</span>
    </div>
  )
}

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const percent = Math.round((used / limit) * 100)
  return (
    <div className="border-b py-2 last:border-0">
      <p className="text-sm font-semibold">{label}</p>
      <div role="meter" aria-label={`${label} used`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(percent, 100)} className="my-1 h-2 overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full', percent >= 100 ? 'bg-negative' : percent >= 80 ? 'bg-warning' : 'bg-positive')} style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <p className="tnum flex justify-between text-xs"><span>{formatPaise(used)} of {formatPaise(limit)}</span><span className="font-bold">{percent}%</span></p>
    </div>
  )
}

export function Replica() {
  const [screen, setScreen] = useState<Screen>('home')
  const [added, setAdded] = useState<Entry[]>([])

  const extra = added.reduce((s, e) => s + e.mine, 0)
  const byCategory = new Map(SPENT.map(([id, rupees]) => [id, rupees * 100]))
  added.forEach(e => byCategory.set(e.categoryId!, (byCategory.get(e.categoryId!) ?? 0) + e.mine))
  const spent = [...byCategory.values()].reduce((a, b) => a + b, 0)
  const categories = [...byCategory].sort((a, b) => b[1] - a[1]).map(([id, value]) => ({ key: id, label: CATEGORIES.get(id)!.name, emoji: EMOJI[id], value }))
  const entries = [...added, ...ENTRIES]
  const daily = DAILY.map((d, i) => (i === DAILY.length - 1 ? { ...d, value: d.value + extra } : d))

  const trend = TREND.map((m, i) => (i === TREND.length - 1 ? { ...m, spent } : m))
  const change = Math.round((1 - spent / TREND[TREND.length - 2].spent) * 100)

  const add = (q: (typeof QUICK)[number]) =>
    setAdded(list => [entry(100 + list.length, 'expense', '2026-06-19', q.title, `${CATEGORIES.get(q.categoryId)!.name} · UPI`, q.rupees, q.categoryId), ...list])

  const budget = (
    <Panel title="Monthly budget">
      <Meter label={`${formatPaise(BUDGET - spent)} left`} used={spent} limit={BUDGET} />
      <p className="mt-1 text-sm text-muted-foreground">You can spend {formatPaise(Math.floor((BUDGET - spent) / 12 / 100) * 100)} a day for the next 12 days.</p>
    </Panel>
  )
  const activity = (
    <Panel title="Recent">
      <div className="divide-y lg:hidden">{entries.slice(0, 7).map(e => <EntryRow key={e.key} entry={e} emoji={emoji(CATEGORIES.get(e.categoryId!))} />)}</div>
      <div className="hidden lg:block"><EntryTable entries={entries.slice(0, 10)} categories={CATEGORIES} emoji={emoji} /></div>
    </Panel>
  )

  const screens: Record<Screen, React.ReactNode> = {
    home: (
      <>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Stat hero label="Total balance" value={BALANCE - extra} hint="3 accounts" icon={Wallet} />
          <Stat label="Income" value={6800000} hint="▲ 0% vs last month" icon={TrendingUp} />
          <Stat label="Spent" value={spent} hint={`▼ ${change}% vs last month`} icon={TrendingDown} />
          <Stat label="To collect" value={266000} hint="from 2 people" icon={HandCoins} />
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          <Panel title="Daily spending" className="flex flex-col lg:col-span-2 [&>div:last-child]:flex-1"><DailyChart days={daily} /></Panel>
          <Panel title="Where your money went"><CategoryBars total={spent} rows={categories} /></Panel>
        </div>
        {activity}
      </>
    ),
    activity,
    people: (
      <>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="You will get" value={266000} hint="from 2 people" icon={HandCoins} />
          <Stat label="You owe" value={115000} hint="to 1 person" icon={ArrowUpRight} />
        </div>
        <Panel title="People">
          {PEOPLE.map(([name, balance]) => (
            <div key={name} className="flex items-center gap-3 border-b py-2 last:border-0">
              <Avatar name={name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{name}</span>
                <span className={cn('tnum block text-xs', balance > 0 ? 'text-positive' : balance < 0 ? 'text-negative' : 'text-muted-foreground')}>
                  {balance > 0 ? `owes you ${formatPaise(balance)}` : balance < 0 ? `you owe ${formatPaise(balance)}` : 'settled up'}
                </span>
              </span>
              {balance !== 0 && <span className="rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold">Settle up</span>}
            </div>
          ))}
        </Panel>
      </>
    ),
    groups: (
      <div className="mx-auto max-w-2xl space-y-3">
        <div className="rounded-3xl bg-linear-to-br from-(--hero-from) to-(--hero-to) p-4 text-white">
          <p className="text-sm text-white/80">🏖️ Goa trip · friends owe you</p>
          <p className="tnum text-4xl font-extrabold tracking-tight">{formatPaise(320000)}</p>
          <div className="mt-3 flex items-end justify-between gap-2">
            <p className="text-xs text-white/75">Your share of spending <b className="tnum text-white">{formatPaise(280000)}</b></p>
            <FaceStack people={GROUP} />
          </div>
        </div>
        <Panel title="Expenses">
          {GROUP_EXPENSES.map(([who, note, paise]) => (
            <div key={note} className="flex items-center gap-2.5 border-b py-2 last:border-0">
              <Face id={who} name={GROUP[who].display_name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{note}</span>
                <span className="block truncate text-xs text-muted-foreground">{GROUP[who].display_name} paid, split three ways</span>
              </span>
              <b className="tnum text-sm">{formatPaise(paise)}</b>
            </div>
          ))}
        </Panel>
        <Panel title="Who pays whom">
          {GROUP_DEBTS.map(([from, paise]) => (
            <div key={from} className="flex items-center gap-2 border-b py-2 last:border-0">
              <Face id={from} name={GROUP[from].display_name} />
              <span className="min-w-0 flex-1 text-sm">{GROUP[from].display_name} → You<b className="tnum block text-positive">{formatPaise(paise)}</b></span>
              <span className="rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold">I got it</span>
            </div>
          ))}
        </Panel>
      </div>
    ),
    reminders: (
      <div className="grid items-start gap-3 lg:grid-cols-2">
        <Panel title="Spending limits">
          <Meter label="🍔 Food, every month" used={byCategory.get(2)!} limit={500000} />
          <Meter label="🚕 Transport, every month" used={byCategory.get(4)!} limit={300000} />
          <Meter label="🎯 Total spending" used={spent} limit={BUDGET} />
        </Panel>
        <Panel title="Payments">
          {[['💸', 'Credit card bill', 'Today', 1245000], ['💸', 'Home rent', '1 Jul · monthly', 1400000], ['🤝', 'Arun pays back', '24 Jun', 224000]].map(([icon, title, when, paise]) => (
            <div key={title} className="flex items-center gap-2 border-b py-2 last:border-0">
              <span>{icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{title}</span>
                <span className={cn('block text-xs', when === 'Today' ? 'font-semibold text-due' : 'text-muted-foreground')}>{when}</span>
              </span>
              <b className="tnum text-sm">{formatPaise(paise as number)}</b>
            </div>
          ))}
        </Panel>
      </div>
    ),
    reports: (
      <div className="grid items-start gap-3 lg:grid-cols-2">
        <Panel title="Last 6 months"><TrendChart months={trend} /></Panel>
        <div className="space-y-3">
          <Panel title="What stands out">
            <ul className="space-y-1.5 text-sm">
              <li>📉 You spent {change}% less than the month before. Nice.</li>
              <li>🐷 You kept {Math.round(((6800000 - spent) / 6800000) * 100)}% of what you earned.</li>
              <li>{categories[0].emoji} {categories[0].label} was your biggest cost: {formatPaise(categories[0].value)}.</li>
            </ul>
          </Panel>
          {budget}
        </div>
      </div>
    ),
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Try it: add an expense</span>
        {QUICK.map(q => <Chip key={q.label} onClick={() => add(q)}>{q.label}</Chip>)}
        {added.length > 0 && <Btn variant="ghost" className="h-8" onClick={() => setAdded([])}><RotateCcw />Reset</Btn>}
      </div>

      <div data-ui="sheet" className="overflow-hidden rounded-2xl border bg-background text-left shadow-[0_30px_80px_-40px_rgb(0_0_0/0.35)]">
        <div className="flex items-center gap-1.5 border-b px-3 py-2" aria-hidden="true">
          {[0, 1, 2].map(i => <span key={i} className="size-2.5 rounded-full bg-muted-foreground/25" />)}
          <span className="mx-auto rounded-md bg-muted px-8 py-0.5 text-xs text-muted-foreground">Sample data</span>
        </div>
        <div className="flex">
          <aside data-ui="sidebar" className="hidden w-44 shrink-0 flex-col gap-0.5 border-r bg-card p-2.5 md:flex">
            <div className="mb-3 flex items-center gap-1.5"><Logo size={24} /><span className="text-sm font-extrabold">Kanakupaaru</span></div>
            {SCREENS.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={screen === id} onClick={() => setScreen(id)} className={cn('flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-semibold', screen === id ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted')}>
                <Icon className="size-4" />{label}
              </button>
            ))}
          </aside>
          <div className="min-w-0 flex-1">
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b p-2 md:hidden">
              {SCREENS.map(s => <Chip key={s.id} active={screen === s.id} onClick={() => setScreen(s.id)}>{s.label}</Chip>)}
            </div>
            <div className="h-[34rem] space-y-3 overflow-y-auto p-3">{screens[screen]}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
