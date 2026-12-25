'use client'
import Link from 'next/link'
import { Bell } from 'lucide-react'
import { useReminders } from '@/lib/reminders'
import { cn } from '@/lib/utils'

/** Opens Reminders; the badge counts alerts you haven't seen. */
export function NotificationBell({ className }: { className?: string }) {
  const count = useReminders().unseen.length
  return (
    <Link href="/reminders" aria-label={count ? `Notifications: ${count} new` : 'Notifications'} title="Notifications" className={cn('relative rounded-full p-2 text-muted-foreground hover:bg-muted', className)}>
      <Bell className="size-5" />
      {count > 0 && <span className="absolute top-0.5 right-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-4 font-bold text-white">{count}</span>}
    </Link>
  )
}
