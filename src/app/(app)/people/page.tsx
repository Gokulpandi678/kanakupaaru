'use client'
import { useState } from 'react'
import Link from 'next/link'
import { HandCoins, Plus, Search } from 'lucide-react'
import { Avatar, Btn, Empty, Field, Loading, LoadError, Modal, Page, Panel } from '@/components/money/kit'
import { SettleModal, type SettleTarget } from '@/components/money/settle'
import { check, currentUserId } from '@/lib/money'
import { createClient } from '@/lib/supabase/client'
import { useQuickAdd } from '@/lib/prefs'
import { useFormat, useMoney, useWrite } from '@/lib/use-money'
import { cn } from '@/lib/utils'

export default function PeoplePage() {
  const { people, personBalance, loading, error } = useMoney()
  const fmt = useFormat()
  const openEntry = useQuickAdd(s => s.open)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [search, setSearch] = useState('')
  const [settling, setSettling] = useState<SettleTarget | null>(null)

  const add = useWrite(async () => {
    const { error } = await createClient().from('people').insert({ user_id: await currentUserId(), name: name.trim(), phone: phone.trim() || null, archived: false })
    check(error)
  }, () => { setAdding(false); setName(''); setPhone('') })

  if (loading) return <Loading />
  if (error) return <LoadError error={error} />

  const all = people.map(p => ({ ...p, balance: personBalance.get(p.id) ?? 0 }))
  const toGet = all.reduce((s, p) => s + Math.max(p.balance, 0), 0)
  const toPay = all.reduce((s, p) => s + Math.max(-p.balance, 0), 0)
  const list = all.filter(p => p.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance) || a.name.localeCompare(b.name))

  return (
    <Page title="People" subtitle="Who owes whom" action={<Btn onClick={() => setAdding(true)}><Plus />Add person</Btn>}>
      <div className="grid grid-cols-2 gap-3">
        <Panel><p className="text-xs font-semibold text-muted-foreground">You will get</p><p className="tnum text-xl font-extrabold text-positive">{fmt(toGet)}</p></Panel>
        <Panel><p className="text-xs font-semibold text-muted-foreground">You owe</p><p className="tnum text-xl font-extrabold text-negative">{fmt(toPay)}</p></Panel>
      </div>

      {all.length > 5 && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input type="search" aria-label="Search people" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search people" className="field pl-10!" />
        </div>
      )}

      {all.length === 0 && <Panel><Empty icon="🤝" title="No people yet" hint="Add friends to split bills and remember who owes what." action={<Btn onClick={() => setAdding(true)}>Add person</Btn>} /></Panel>}
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {list.map(p => (
          <div key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border bg-card px-3 py-2 md:rounded-xl">
            <Link href={`/people/${p.id}`} className="flex min-w-0 flex-1 basis-40 items-center gap-3">
              <Avatar name={p.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.name}</span>
                <span className={cn('tnum block text-sm', p.balance > 0 ? 'text-positive' : p.balance < 0 ? 'text-negative' : 'text-muted-foreground')}>
                  {p.balance > 0 ? `owes you ${fmt(p.balance)}` : p.balance < 0 ? `you owe ${fmt(-p.balance)}` : 'settled up'}
                </span>
              </span>
            </Link>
            <span className="ml-auto flex gap-1">
              <Btn variant="ghost" className="h-8 px-2" title="Give or take money" aria-label={`Give or take money with ${p.name}`} onClick={() => openEntry({ kind: 'lend', personId: p.id })}><HandCoins /></Btn>
            {p.balance !== 0 && (
              <>
                <Btn variant="soft" className="h-8" onClick={() => setSettling(p)}>Settle up</Btn>
              </>
            )}
            </span>
          </div>
        ))}
      </div>

      <SettleModal person={settling} onClose={() => setSettling(null)} />
      <Modal open={adding} onClose={() => setAdding(false)} title="New person">
        <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (name.trim() && !add.isPending) add.mutate() }}>
          <Field label="Name"><input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Rahul" className="field" /></Field>
          <Field label="Phone (optional)"><input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 98765 43210" className="field" /></Field>
          <Btn type="submit" className="w-full" disabled={!name.trim() || add.isPending}>{add.isPending ? 'Adding…' : 'Add person'}</Btn>
        </form>
      </Modal>
    </Page>
  )
}
