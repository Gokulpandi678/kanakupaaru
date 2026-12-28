'use client'
import { useState } from 'react'
import { Chip, Segmented } from '@/components/money/kit'
import { splitShares } from '@/lib/money'
import { cn, formatPaise } from '@/lib/utils'

const rupees = (value: number) => formatPaise(Math.round(value) * 100)

function Slider({ label, value, onChange, min, max, step, format = rupees }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number; format?: (v: number) => string }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <b className="tnum text-base">{format(value)}</b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} className="mt-1 w-full cursor-pointer accent-primary" />
    </label>
  )
}

function Result({ label, value, note, bad }: { label: string; value: string; note: string; bad?: boolean }) {
  return (
    <div className="border-t pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-10" aria-live="polite">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn('tnum text-5xl font-extrabold tracking-tighter break-words', bad && 'text-negative')}>{value}</p>
      <p className="mt-2 text-sm text-muted-foreground">{note}</p>
    </div>
  )
}

const layout = 'grid items-center gap-8 md:grid-cols-2 md:gap-10'

function SafeToSpend() {
  const [budget, setBudget] = useState(30000)
  const [spent, setSpent] = useState(12500)
  const [days, setDays] = useState(12)
  const left = budget - spent
  return (
    <div className={layout}>
      <div className="space-y-5">
        <Slider label="Monthly budget" value={budget} onChange={setBudget} min={5000} max={150000} step={1000} />
        <Slider label="Spent so far" value={spent} onChange={setSpent} min={0} max={150000} step={500} />
        <Slider label="Days left in the month" value={days} onChange={setDays} min={1} max={31} step={1} format={String} />
      </div>
      {left < 0
        ? <Result bad label="Over budget by" value={rupees(-left)} note="The app warns you before you get here." />
        : <Result label="Safe to spend each day" value={rupees(Math.floor(left / days))} note={`${rupees(left)} left, spread over ${days} day${days > 1 ? 's' : ''}.`} />}
    </div>
  )
}

const FRIENDS = ['Arun', 'Priya', 'Karthik', 'Divya', 'Meena']

function SplitBill() {
  const [bill, setBill] = useState(2400)
  const [count, setCount] = useState(3)
  const [mine, setMine] = useState('')
  const people = FRIENDS.slice(0, count).map((_, i) => i + 1)
  const own = mine === '' ? undefined : Math.min(Math.round(Number(mine) * 100) || 0, bill * 100)
  const { amounts } = splitShares(bill * 100, people, { 0: own })
  const owed = people.reduce((s, id) => s + amounts.get(id)!, 0)
  return (
    <div className={layout}>
      <div className="space-y-5">
        <Slider label="Bill amount" value={bill} onChange={setBill} min={100} max={20000} step={100} />
        <Slider label="Friends with you" value={count} onChange={setCount} min={1} max={FRIENDS.length} step={1} format={String} />
        <label className="block text-sm">
          <span className="text-muted-foreground">Your share, if it is different (₹)</span>
          <input inputMode="decimal" value={mine} onChange={e => setMine(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="Split equally" className="field tnum mt-1" />
        </label>
      </div>
      <div className="border-t pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-10" aria-live="polite">
        <p className="text-sm text-muted-foreground">You will get back</p>
        <p className="tnum text-5xl font-extrabold tracking-tighter break-words">{formatPaise(owed)}</p>
        <ul className="mt-3 divide-y text-sm">
          {['You', ...FRIENDS.slice(0, count)].map((name, i) => (
            <li key={name} className="flex justify-between py-1.5"><span>{name}</span><b className="tnum">{formatPaise(amounts.get(i)!)}</b></li>
          ))}
        </ul>
      </div>
    </div>
  )
}

const HABITS = [['☕ Coffee', 120], ['🍔 Food delivery', 350], ['🚕 Cab ride', 240]] as const

function SmallHabits() {
  const [price, setPrice] = useState(120)
  const [perWeek, setPerWeek] = useState(5)
  const year = price * perWeek * 52
  return (
    <div className={layout}>
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {HABITS.map(([label, value]) => <Chip key={label} active={price === value} onClick={() => setPrice(value)}>{label}</Chip>)}
        </div>
        <Slider label="Cost each time" value={price} onChange={setPrice} min={10} max={2000} step={10} />
        <Slider label="Times a week" value={perWeek} onChange={setPerWeek} min={1} max={21} step={1} format={String} />
      </div>
      <Result label="It costs you, every year" value={rupees(year)} note={`About ${rupees(year / 12)} a month. Halving it keeps ${rupees(year / 2)} a year.`} />
    </div>
  )
}

const TOOLS = { safe: SafeToSpend, split: SplitBill, habit: SmallHabits }

export function Calculators() {
  const [tool, setTool] = useState<keyof typeof TOOLS>('safe')
  const Tool = TOOLS[tool]
  return (
    <div>
      <Segmented value={tool} onChange={setTool} className="mb-8 max-w-lg" options={[{ value: 'safe', label: 'Safe to spend' }, { value: 'split', label: 'Split a bill' }, { value: 'habit', label: 'Small habits' }]} />
      <Tool />
    </div>
  )
}
