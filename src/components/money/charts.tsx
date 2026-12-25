'use client'
import { useState } from 'react'
import { useFormat } from '@/lib/use-money'

export function CategoryBars({ rows, total }: { rows: { key: number; label: string; emoji: string; value: number }[]; total: number }) {
  const fmt = useFormat()
  const max = Math.max(...rows.map(r => r.value), 1)
  return (
    <ul className="space-y-3">
      {rows.map(r => (
        <li key={r.key} title={`${r.label}: ${Math.round((r.value / total) * 100)}% of spending`}>
          <div className="mb-1 flex items-baseline gap-2 text-sm">
            <span>{r.emoji}</span>
            <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
            <span className="tnum text-xs text-muted-foreground">{Math.round((r.value / total) * 100)}%</span>
            <span className="tnum font-bold">{fmt(r.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

/** Income vs expense columns, one shared axis, with hover/focus readout. */
export function TrendChart({ months }: { months: { key: string; label: string; income: number; spent: number }[] }) {
  const fmt = useFormat()
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(...months.flatMap(m => [m.income, m.spent]), 1)
  const shown = months[active ?? months.length - 1]
  const series = [['income', 'Income', 'var(--series-income)'], ['spent', 'Spent', 'var(--series-expense)']] as const
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" aria-live="polite">
        <span className="font-bold">{shown.label}</span>
        {series.map(([key, label, color]) => (
          <span key={key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: color }} />
            <span className="text-muted-foreground">{label}</span>
            <span className="tnum font-bold">{fmt(shown[key])}</span>
          </span>
        ))}
      </div>
      <div className="flex h-48 items-stretch border-b" onMouseLeave={() => setActive(null)}>
        {months.map((m, i) => (
          <button key={m.key} type="button" onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)}
            aria-label={`${m.label}: income ${fmt(m.income)}, spent ${fmt(m.spent)}`}
            className={`flex flex-1 items-end justify-center gap-0.5 rounded-t-lg px-1 ${active === i ? 'bg-muted' : ''}`}>
            {series.map(([key, , color]) => <span key={key} className="w-full max-w-5 rounded-t-sm" style={{ height: `${(m[key] / max) * 100}%`, background: color }} />)}
          </button>
        ))}
      </div>
      <div className="mt-1 flex text-center text-xs text-muted-foreground">
        {months.map(m => <span key={m.key} className="flex-1">{m.label.slice(0, 3)}</span>)}
      </div>
    </div>
  )
}

/** One column per day. Hover, focus or tap a column to read it. */
export function DailyChart({ days }: { days: { key: string; label: string; value: number }[] }) {
  const fmt = useFormat()
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(...days.map(d => d.value), 1)
  const shown = days[active ?? days.length - 1]
  const total = days.reduce((s, d) => s + d.value, 0)
  return (
    <div className="flex h-full min-h-44 flex-col">
      <p className="mb-2 flex flex-wrap justify-between gap-x-3 text-sm" aria-live="polite">
        <span><span className="text-muted-foreground">{shown.label}</span> <b className="tnum">{fmt(shown.value)}</b></span>
        <span className="text-muted-foreground">30-day total <b className="tnum text-foreground">{fmt(total)}</b></span>
      </p>
      <div className="flex min-h-32 flex-1 items-stretch gap-0.5 border-b" onMouseLeave={() => setActive(null)}>
        {days.map((d, i) => (
          <button key={d.key} type="button" onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)} aria-label={`${d.label}: ${fmt(d.value)}`}
            className={`relative min-w-0 flex-1 rounded-t-sm ${active === i ? 'bg-muted' : ''}`}>
            <span className="absolute inset-x-0 bottom-0 rounded-t-sm" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 3 : 0, background: 'var(--series-expense)' }} />
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground"><span>{days[0].label}</span><span>{days[Math.floor(days.length / 2)].label}</span><span>Today</span></div>
    </div>
  )
}
