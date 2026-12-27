'use client'
import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { currentUserId, type Entry } from '@/lib/money'
import type { Reminder } from '@/lib/supabase/types'
import { useMoney } from '@/lib/use-money'
import { usePrefs } from '@/lib/prefs'
import { localISO, todayISO } from '@/lib/utils'

export const DUE_SOON_DAYS = 3

const toDate = (iso: string) => new Date(`${iso}T00:00`)
export const daysBetween = (from: string, to: string) => Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000)

/** The dates a spending limit currently covers. Weeks start on Monday. */
export function periodRange(r: Reminder, today = todayISO()): [string, string] {
  if (r.period === 'custom') return [r.start_date ?? today, r.end_date ?? today]
  const d = toDate(today)
  if (r.period === 'week') {
    const monday = d.getDate() - ((d.getDay() + 6) % 7)
    return [localISO(new Date(d.getFullYear(), d.getMonth(), monday)), localISO(new Date(d.getFullYear(), d.getMonth(), monday + 6))]
  }
  return [localISO(new Date(d.getFullYear(), d.getMonth(), 1)), localISO(new Date(d.getFullYear(), d.getMonth() + 1, 0))]
}

/** Next due date of a repeating reminder. `anchor` keeps e.g. the 31st from drifting after February. */
export function nextDue(due: string, repeat: string, anchor: string) {
  const d = toDate(due)
  if (repeat === 'weekly') return localISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7))
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate()
  return localISO(new Date(d.getFullYear(), d.getMonth() + 1, Math.min(toDate(anchor).getDate(), lastDay)))
}

export function budgetStatus(r: Reminder, entries: Entry[], today = todayISO()) {
  const [from, to] = periodRange(r, today)
  const spent = entries
    .filter(e => e.kind === 'expense' && e.date >= from && e.date <= to && (r.category_id === null || e.categoryId === r.category_id))
    .reduce((sum, e) => sum + e.mine, 0)
  return { from, to, spent, percent: Math.round((spent / r.amount) * 100), live: today >= from && today <= to }
}

export interface Alert {
  key: string // changes when the situation changes, so each is announced once
  reminder: Reminder
  level: 'over' | 'warn'
  spent: number
  days: number
}

export function buildAlerts(reminders: Reminder[], entries: Entry[], today = todayISO()): Alert[] {
  return reminders.filter(r => r.active).flatMap((r): Alert[] => {
    if (r.kind === 'budget') {
      const s = budgetStatus(r, entries, today)
      if (!s.live || s.percent < r.alert_percent) return []
      const level = s.spent >= r.amount ? 'over' : 'warn'
      return [{ key: `${r.id}:${s.from}:${level}`, reminder: r, level, spent: s.spent, days: daysBetween(today, s.to) }]
    }
    const days = daysBetween(today, r.due_date ?? today)
    if (days > DUE_SOON_DAYS) return []
    const level = days <= 0 ? 'over' : 'warn'
    return [{ key: `${r.id}:${r.due_date}:${days < 0 ? 'late' : days === 0 ? 'today' : 'soon'}`, reminder: r, level, spent: 0, days }]
  }).sort((a, b) => (a.level === b.level ? a.days - b.days : a.level === 'over' ? -1 : 1))
}

async function fetchReminders(): Promise<{ list: Reminder[]; missingTable: boolean }> {
  const { data, error } = await createClient().from('reminders').select('*').eq('user_id', await currentUserId()).order('id')
  // The table was added later: tell the user to run the script rather than failing
  if (error?.code === 'PGRST205' || error?.code === '42P01') return { list: [], missingTable: true }
  if (error) throw new Error(error.message)
  return { list: data, missingTable: false }
}

export function useReminders() {
  const { entries, loading } = useMoney()
  const query = useQuery({ queryKey: ['reminders'], queryFn: fetchReminders })
  const [today, setToday] = useState('') // empty until mounted: no clock reads while prerendering

  useEffect(() => {
    const tick = () => setToday(todayISO())
    tick()
    const timer = setInterval(tick, 60_000) // notice midnight in a long-open tab
    return () => clearInterval(timer)
  }, [])

  const reminders = useMemo(() => query.data?.list ?? [], [query.data])
  const alerts = useMemo(() => (loading || !today ? [] : buildAlerts(reminders, entries, today)), [reminders, entries, loading, today])
  const seen = usePrefs(s => s.seenAlerts)
  const unseen = useMemo(() => alerts.filter(a => !seen.includes(a.key)), [alerts, seen])
  return { reminders, alerts, unseen, today, missingTable: query.data?.missingTable ?? false, loading: query.isPending, error: query.error }
}
