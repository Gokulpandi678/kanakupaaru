'use client'
import { useEffect } from 'react'
import { useReminders } from '@/lib/reminders'
import { toast } from '@/components/ui/toast'
import { useAlertDetail, useReminderText } from './alerts'

const SEEN = 'money-notified'

/** Announces each new alert once: an in-app toast, plus a device notification if allowed. */
export function Notifier() {
  const { alerts } = useReminders()
  const title = useReminderText()
  const detail = useAlertDetail()

  useEffect(() => {
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')
  }, [])

  useEffect(() => {
    const seen: string[] = JSON.parse(localStorage.getItem(SEEN) ?? '[]')
    const fresh = alerts.filter(a => !seen.includes(a.key))
    if (!fresh.length) return
    localStorage.setItem(SEEN, JSON.stringify([...seen, ...fresh.map(a => a.key)].slice(-200)))
    fresh.slice(0, 3).forEach(a => {
      const heading = title(a.reminder)
      const body = detail(a)
      toast.add({ type: 'warning', title: heading, description: body, timeout: 8000 })
      // Android only allows notifications through a service worker
      if ('Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
        void navigator.serviceWorker.ready.then(sw => sw.showNotification(heading, { body, tag: a.key, icon: '/icon' }))
      }
    })
  }, [alerts, title, detail])

  return null
}
