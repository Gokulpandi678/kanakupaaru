'use client'
import Link from 'next/link'
import { ChevronRight, Users } from 'lucide-react'
import { myShare, useGroups } from '@/lib/groups'
import { useFormat } from '@/lib/use-money'
import { monthISO } from '@/lib/utils'

/** One line on Home with where you stand across groups. Silent when you have none. */
export function GroupsBanner() {
  const { groups } = useGroups()
  const fmt = useFormat()
  if (!groups.length) return null

  let get = 0, owe = 0, toConfirm = 0, month = 0
  for (const g of groups) {
    const v = g.balance.get(g.me.id) ?? 0
    if (v > 0) get += v
    else owe -= v
    toConfirm += g.settlements.filter(s => s.status === 'pending' && s.to_member === g.me.id).length
    month += myShare(g, monthISO())
  }

  return (
    <Link href="/groups" data-ui="panel" className="flex items-center gap-3 rounded-2xl border bg-card px-3 py-2.5 transition hover:border-ring md:rounded-xl">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground"><Users className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">
          Groups:{' '}
          {get || owe ? <><span className="tnum text-positive">get {fmt(get)}</span> · <span className="tnum text-negative">owe {fmt(owe)}</span></> : 'all settled'}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {toConfirm ? `${toConfirm} payment${toConfirm === 1 ? '' : 's'} waiting for you to confirm` : `Your share this month ${fmt(month)}`}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
    </Link>
  )
}
