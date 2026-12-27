'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowDownLeft, ArrowUpRight, Handshake } from 'lucide-react'
import { Avatar, Btn, Empty, Loading, LoadError, Page, Panel, Confirm } from '@/components/money/kit'
import { SettleModal, type SettleTarget } from '@/components/money/settle'
import { check } from '@/lib/money'
import { createClient } from '@/lib/supabase/client'
import { useQuickAdd } from '@/lib/prefs'
import { useFormat, useMoney, useWrite } from '@/lib/use-money'
import { cn, formatDate } from '@/lib/utils'

export default function PersonPage() {
  const id = Number(useParams<{ id: string }>().id)
  const router = useRouter()
  const { data, personBalance, loading, error } = useMoney()
  const fmt = useFormat()
  const openEntry = useQuickAdd(s => s.open)
  const [settling, setSettling] = useState<SettleTarget | null>(null)
  const archive = useWrite(async () => {
    check((await createClient().from('people').update({ archived: true }).eq('id', id)).error)
  }, () => router.push('/people'))

  if (loading) return <Loading />
  if (error) return <LoadError error={error} />
  const person = data.people.find(p => p.id === id)
  if (!person) return <div className="p-8"><Empty icon="🤷" title="Person not found" action={<Link href="/people"><Btn>Back to People</Btn></Link>} /></div>

  const balance = personBalance.get(id) ?? 0
  const txns = new Map(data.transactions.map(t => [t.id, t]))
  const history = [
    ...data.allocations.filter(a => a.person_id === id && a.type !== 'myShare').map(a => ({
      key: `a${a.id}`, date: txns.get(a.transaction_id)?.date ?? '',
      title: txns.get(a.transaction_id)?.note || (a.type === 'receivable' ? 'Split bill' : 'They paid for you'),
      amount: a.type === 'receivable' ? a.amount : -a.amount,
    })),
    ...data.settlements.filter(s => s.person_id === id).map(s => ({
      key: `s${s.id}`, date: s.date,
      title: s.note || (s.direction === 'received' ? 'You got money' : 'You gave money'),
      amount: s.direction === 'received' ? -s.amount : s.amount,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <Page title={person.name} subtitle={person.phone ?? undefined} back="/people">
      <div className="grid items-start gap-3 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <Panel className="flex flex-col items-center gap-1.5 text-center">
        <Avatar name={person.name} className="size-14 text-lg" />
        <p className="text-sm text-muted-foreground">{balance > 0 ? 'owes you' : balance < 0 ? 'you owe' : 'All settled up 🎉'}</p>
        <p className={cn('tnum text-3xl font-extrabold', balance > 0 && 'text-positive', balance < 0 && 'text-negative')}>{fmt(Math.abs(balance))}</p>
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <Btn variant="soft" onClick={() => openEntry({ kind: 'lend', direction: 'paid', personId: id })}><ArrowUpRight />I gave</Btn>
          <Btn variant="soft" onClick={() => openEntry({ kind: 'lend', direction: 'received', personId: id })}><ArrowDownLeft />I got</Btn>
          {balance !== 0 && <Btn onClick={() => setSettling({ id, name: person.name, balance })}><Handshake />Settle up</Btn>}
          {balance === 0 && (
            <Confirm title="Archive person?" message={`${person.name} will be hidden from People. Past entries are kept.`} action="Archive" onConfirm={() => archive.mutate()}>
              {ask => <Btn variant="ghost" disabled={archive.isPending} onClick={ask}>Archive person</Btn>}
            </Confirm>
          )}
        </div>
      </Panel>
      <Panel title="History">
        {history.length === 0 && <p className="py-4 text-sm text-muted-foreground">Nothing yet. Use I gave or I got above, or split a bill with {person.name}.</p>}
        {history.map(h => (
          <div key={h.key} className="flex items-center justify-between gap-3 border-b py-1.5 last:border-0">
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{h.title}</span>
              <span className="block text-xs text-muted-foreground">{h.date && formatDate(h.date)}</span>
            </span>
            <span className={cn('tnum text-sm font-bold', h.amount > 0 ? 'text-positive' : 'text-negative')}>{h.amount > 0 ? '+' : ''}{fmt(h.amount)}</span>
          </div>
        ))}
      </Panel>
      </div>
      <SettleModal person={settling} onClose={() => setSettling(null)} />
    </Page>
  )
}
