'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { BarChart3, Bell, Home, List, LogOut, Menu, Plus, Settings, Tag, TrendingUp, Users, UsersRound, Wallet } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { ACCENTS, useFresh, usePrefs, useQuickAdd } from '@/lib/prefs'
import { cn } from '@/lib/utils'
import { EntryForm } from './entry-form'
import { Logo } from './logo'
import { Notifier } from './notifier'
import { useReminders } from '@/lib/reminders'
import { useSettingsSync } from '@/lib/settings-sync'
import { Btn, Modal, Confirm } from './kit'

export const NAV = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/activity', label: 'Activity', icon: List },
  { href: '/people', label: 'People', icon: Users },
  { href: '/groups', label: 'Groups', icon: UsersRound },
  { href: '/accounts', label: 'Accounts', icon: Wallet },
  { href: '/investments', label: 'Portfolio', icon: TrendingUp },
  { href: '/reminders', label: 'Reminders', icon: Bell },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
  { href: '/categories', label: 'Categories', icon: Tag },
  { href: '/settings', label: 'Settings', icon: Settings },
]

/** The menu in the user's order. Links they have not placed, such as ones added later, go last. */
export function orderNav(order: string[]) {
  const rank = (href: string) => { const i = order.indexOf(href); return i < 0 ? order.length : i }
  return [...NAV].sort((a, b) => rank(a.href) - rank(b.href))
}

/** On phones this many links sit in the bottom bar; the rest are under More. */
export const BAR_SLOTS = 3

const tab = (on: boolean) => cn('flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold active:opacity-60', on ? 'text-foreground' : 'text-muted-foreground')
const pill = (on: boolean) => cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', on && 'bg-accent text-accent-foreground')
const sheetItem = 'flex flex-col items-center gap-1.5 rounded-2xl bg-muted py-3.5 text-xs font-semibold active:scale-95'

export function useSignOut() {
  const router = useRouter()
  const qc = useQueryClient()
  return async () => {
    await createClient().auth.signOut()
    qc.clear() // never show the previous user's cached money
    router.push('/login')
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const signOut = useSignOut()
  const [more, setMore] = useState(false)
  const due = useReminders().unseen.length
  const { draft, open, close } = useQuickAdd()
  const { accent, style, navOrder } = usePrefs()
  const nav = orderNav(navOrder)
  const bar = nav.slice(0, BAR_SLOTS)
  const rest = nav.slice(BAR_SLOTS)
  // The reminder dot follows Reminders: on its own tab, or on More when it is in there
  const dueInMore = due > 0 && rest.some(n => n.href === '/reminders')
  const active = (href: string) => pathname === href || pathname.startsWith(href + '/')

  // Declared first: saved preferences load before the effects below apply them
  useEffect(() => { void usePrefs.persist.rehydrate() }, [])
  useSettingsSync()
  useEffect(() => {
    document.documentElement.dataset.accent = ACCENTS.some(a => a.id === accent) ? accent : 'violet'
  }, [accent])
  useEffect(() => {
    document.documentElement.dataset.style = style
  }, [style])

  useEffect(() => {
    if (pathname !== '/reminders') useFresh.getState().clear()
  }, [pathname])

  // Press N anywhere to add an entry
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key?.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.target as HTMLElement).closest('input, textarea, select, [role="dialog"]')) return
      e.preventDefault()
      open()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside data-ui="sidebar" className="hidden w-60 shrink-0 flex-col border-r bg-card p-2.5 md:flex">
        <div className="mb-3 flex items-center gap-1.5">
          <Logo size={32} className="shrink-0" />
          <span className="min-w-0 truncate text-sm font-extrabold">Kanakupaaru</span>
        </div>
        <Btn className="mb-2 w-full" onClick={() => open()}>
          <Plus /> Add entry <kbd className="ml-auto rounded bg-black/15 px-1.5 text-xs">N</kbd>
        </Btn>
        <nav className="flex-1 space-y-0.5">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined} className={cn('flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-semibold transition', active(href) ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
              <Icon className="size-4.5" />{label}
              {href === '/reminders' && due > 0 && <span className="ml-auto rounded-full bg-destructive px-1.5 text-xs font-bold text-white">{due}</span>}
            </Link>
          ))}
        </nav>
        <Confirm title="Sign out?" message="You will need to sign in again to see your money." action="Sign out" onConfirm={signOut}>
            {ask => <Btn variant="ghost" className="justify-start" onClick={ask}><LogOut /> Sign out</Btn>}
          </Confirm>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>

      <nav data-ui="tabbar" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        {[bar[0], bar[1], null, bar[2]].map(item => item ? (
          <Link key={item.href} href={item.href} className={tab(active(item.href))}>
            <span className={cn('relative', pill(active(item.href)))}><item.icon className="size-5" />{item.href === '/reminders' && due > 0 && <span className="absolute top-0 right-1.5 size-2.5 rounded-full bg-destructive" />}</span>{item.label}
          </Link>
        ) : (
          <button key="add" type="button" onClick={() => open()} aria-label="Add entry" className="mx-auto -mt-5 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg transition active:scale-90">
            <Plus className="size-7" />
          </button>
        ))}
        <button type="button" onClick={() => setMore(true)} className={tab(rest.some(n => active(n.href)))}>
          <span className={cn('relative', pill(rest.some(n => active(n.href))))}><Menu className="size-5" />{dueInMore && <span className="absolute top-0 right-1.5 size-2.5 rounded-full bg-destructive" />}</span>More
        </button>
      </nav>

      <Modal open={more} onClose={() => setMore(false)} title="More">
        <div className="grid grid-cols-3 gap-2">
          {rest.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => setMore(false)} className={cn(sheetItem, active(href) && 'bg-accent text-accent-foreground')}><Icon className="size-6" />{label}{href === '/reminders' && due > 0 ? ` (${due})` : ''}</Link>
          ))}
          <Confirm title="Sign out?" message="You will need to sign in again to see your money." action="Sign out" onConfirm={signOut}>
            {ask => <button type="button" className={sheetItem} onClick={ask}><LogOut className="size-6" />Sign out</button>}
          </Confirm>
        </div>
      </Modal>

      <Notifier />

      <Modal open={draft !== null} onClose={close} title={draft?.edit ? 'Edit entry' : 'New entry'}>
        {draft && <EntryForm draft={draft} onDone={close} />}
      </Modal>
    </div>
  )
}
