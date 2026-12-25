'use client'
import Link from 'next/link'
import type { Alert } from '@/lib/reminders'
import { useFresh, usePrefs } from '@/lib/prefs'
import type { Reminder } from '@/lib/supabase/types'
import { useFormat, useMoney } from '@/lib/use-money'
import { cn, formatDate } from '@/lib/utils'

export function useReminderText() {
  const { data } = useMoney()
  return (r: Reminder) => {
    if (r.title) return r.title
    if (r.kind === 'budget') return `${data.categories.find(c => c.id === r.category_id)?.name ?? 'Total'} spending limit`
    const name = data.people.find(p => p.id === r.person_id)?.name ?? 'someone'
    return r.kind === 'pay' ? `Pay ${name}` : `Collect from ${name}`
  }
}

export function useAlertDetail() {
  const fmt = useFormat()
  return ({ reminder: r, level, spent, days }: Alert) => {
    if (r.kind === 'budget') {
      return level === 'over'
        ? `Limit crossed: ${fmt(spent)} of ${fmt(r.amount)}`
        : `${Math.round((spent / r.amount) * 100)}% used: ${fmt(r.amount - spent)} left`
    }
    const when = days < 0 ? `overdue since ${formatDate(r.due_date!)}` : days === 0 ? 'due today' : `due in ${days} day${days > 1 ? 's' : ''}`
    return `${fmt(r.amount)} · ${when}`
  }
}

/** "New" until you've opened Reminders, "Seen" after that. */
export function AlertTag({ alert }: { alert: Alert }) {
  const seen = usePrefs(s => s.seenAlerts.includes(alert.key))
  const fresh = useFresh(s => s.keys.includes(alert.key))
  return !seen || fresh
    ? <span className="shrink-0 rounded-full bg-destructive px-2 py-px text-[10px] font-bold text-white uppercase">New</span>
    : <span className="shrink-0 rounded-full border bg-card px-2 py-px text-[10px] font-semibold text-muted-foreground uppercase">✓ Seen</span>
}

export function AlertList({ alerts }: { alerts: Alert[] }) {
  const title = useReminderText()
  const detail = useAlertDetail()
  return (
    <ul className="grid gap-1.5 lg:grid-cols-2">
      {alerts.map(a => (
        <li key={a.key}>
          <Link href="/reminders" className={cn('flex items-center gap-2.5 rounded-xl px-2.5 py-2', a.level === 'over' ? 'bg-negative/10' : 'bg-due/10')}>
            <span>{a.reminder.kind === 'budget' ? (a.level === 'over' ? '🚨' : '⚠️') : a.reminder.kind === 'pay' ? '💸' : '🤝'}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{title(a.reminder)}</span>
              <span className={cn('block truncate text-xs font-medium', a.level === 'over' ? 'text-negative' : 'text-due')}>{detail(a)}</span>
            </span>
            <AlertTag alert={a} />
          </Link>
        </li>
      ))}
    </ul>
  )
}
