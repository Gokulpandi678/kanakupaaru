'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Copy, Pencil, Search, Trash2, UsersRound } from 'lucide-react'
import { Btn, Chip, Empty, Loading, LoadError, Modal, Page, Panel } from '@/components/money/kit'
import { amountSign, EntryRow, EntryTable, useCategoryEmoji } from '@/components/money/shared'
import { deleteEntry, editDraft, type Entry } from '@/lib/money'
import { useQuickAdd } from '@/lib/prefs'
import { useFormat, useMoney, useWrite } from '@/lib/use-money'
import { monthISO, todayISO } from '@/lib/utils'

const KINDS = [['all', 'All'], ['expense', 'Expenses'], ['income', 'Income'], ['transfer', 'Transfers'], ['settlement', 'Given & received'], ['gain', 'Gains & losses']] as const

export default function ActivityPage() {
  const { entries, accounts, data, loading, error } = useMoney()
  const emoji = useCategoryEmoji()
  const fmt = useFormat()
  const open = useQuickAdd(s => s.open)
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>('all')
  const [month, setMonth] = useState(monthISO())
  const [account, setAccount] = useState('')
  const [removing, setRemoving] = useState<Entry | null>(null)
  const [limit, setLimit] = useState(200)
  const [selected, setSelected] = useState<Entry | null>(null)

  const remove = useWrite((e: Entry) => deleteEntry(e.source, e.id), () => setRemoving(null))

  const repeat = (e: Entry) => open({ kind: e.kind as 'expense', amount: String(e.amount / 100), note: e.note, accountId: e.accountId ?? undefined, toAccountId: e.toAccountId ?? undefined, categoryId: e.categoryId })

  const edit = (e: Entry) => { const draft = editDraft(data, e); if (draft) open(draft) }

  if (loading) return <Loading />
  if (error) return <LoadError error={error} />

  const byId = new Map(data.categories.map(c => [c.id, c]))
  const q = search.trim().toLowerCase()
  const list = entries.filter(e =>
    (kind === 'all' || e.kind === kind) &&
    (!month || e.date.startsWith(month)) &&
    (!account || String(e.accountId) === account || String(e.toAccountId) === account) &&
    (!q || `${e.title} ${e.subtitle} ${e.amount / 100}`.toLowerCase().includes(q)))
  const days = new Map<string, Entry[]>()
  list.slice(0, limit).forEach(e => days.set(e.date, [...(days.get(e.date) ?? []), e]))
  const filtered = q || kind !== 'all' || account || month
  const dayLabel = (d: string) => d === todayISO() ? 'Today' : new Date(`${d}T00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <Page title="Activity" subtitle={`${list.length} entr${list.length === 1 ? 'y' : 'ies'}`} >
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative lg:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input type="search" aria-label="Search entries" value={search} onChange={e => { setSearch(e.target.value); if (e.target.value) setMonth('') }} placeholder="Search note, category, person or amount" className="field pl-9!" />
        </div>
        <div className="flex gap-2">
          <input type="month" aria-label="Month" value={month} onChange={e => setMonth(e.target.value)} className="field min-w-0 lg:w-52!" />
          <select aria-label="Account" value={account} onChange={e => setAccount(e.target.value)} className="field min-w-0 lg:w-44!">
            <option value="">All accounts</option>
            {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          {month && <Btn variant="ghost" className="shrink-0" onClick={() => setMonth('')}>All time</Btn>}
        </div>
        <div className="no-scrollbar -mx-3 flex gap-1.5 overflow-x-auto px-3 py-0.5 lg:mx-0 lg:px-0">
          {KINDS.map(([v, label]) => <Chip key={v} active={kind === v} onClick={() => setKind(v)}>{label}</Chip>)}
        </div>
      </div>

      {list.length === 0 && (
        <Panel><Empty icon="🔍" title={filtered ? 'Nothing matches' : 'No entries yet'} hint={filtered ? 'Try another search, month or filter.' : 'Press the add button to record your first one.'} action={<Btn onClick={() => open()}>Add entry</Btn>} /></Panel>
      )}

      {list.length > 0 && (
        <Panel className="hidden overflow-x-auto md:block">
          <EntryTable entries={list.slice(0, limit)} categories={byId} emoji={emoji} actions={e => e.source === 'group' ? (
            <Link href={`/groups/${e.groupId}`} aria-label={`Open the group for ${e.title}`} title="Open group" className="inline-block rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"><UsersRound className="size-4" /></Link>
          ) : (
            <>
              {e.kind !== 'settlement' && e.kind !== 'gain' && <button type="button" aria-label={`Repeat ${e.title}`} title="Repeat" className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => repeat(e)}><Copy className="size-4" /></button>}
              {editDraft(data, e) && <button type="button" aria-label={`Edit ${e.title}`} title="Edit" className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => edit(e)}><Pencil className="size-4" /></button>}
              <button type="button" aria-label={`Delete ${e.title}`} title="Delete" className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => setRemoving(e)}><Trash2 className="size-4" /></button>
            </>
          )} />
        </Panel>
      )}

      <div className="space-y-2 md:hidden">
        {[...days].map(([date, items]) => {
          const spent = items.filter(e => e.kind === 'expense').reduce((s, e) => s + e.mine, 0)
          return (
            <section key={date}>
              <h2 className="flex justify-between px-1 pb-1 text-xs font-bold text-muted-foreground"><span>{dayLabel(date)}</span>{spent > 0 && <span className="tnum">spent {fmt(spent)}</span>}</h2>
              <Panel className="divide-y py-0.5!">
                {items.map(e => <EntryRow key={e.key} entry={e} emoji={emoji(byId.get(e.categoryId!))} onClick={() => setSelected(e)} />)}
              </Panel>
            </section>
          )
        })}
      </div>
      {list.length > limit && <Btn variant="soft" className="w-full" onClick={() => setLimit(limit + 200)}>Show more</Btn>}

      <Modal open={selected !== null} onClose={() => setSelected(null)} title={selected?.title ?? ''}>
        <p className="tnum mb-1 text-3xl font-extrabold">{selected?.kind === 'gain' && amountSign(selected)}{fmt(Math.abs(selected?.amount ?? 0))}</p>
        <p className="mb-4 text-sm text-muted-foreground">{selected && `${dayLabel(selected.date)} · ${selected.subtitle}`}</p>
        {selected?.source === 'group' ? (
          <Link href={`/groups/${selected.groupId}`} className="block"><Btn className="w-full"><UsersRound />Open group to change</Btn></Link>
        ) : <div className="flex gap-2">
          {selected?.kind !== 'settlement' && selected?.kind !== 'gain' && <Btn variant="soft" className="flex-1" onClick={() => { repeat(selected!); setSelected(null) }}><Copy />Repeat</Btn>}
          {selected && editDraft(data, selected) && <Btn variant="soft" className="flex-1" onClick={() => { edit(selected); setSelected(null) }}><Pencil />Edit</Btn>}
          <Btn variant="danger" className="flex-1" onClick={() => { setRemoving(selected); setSelected(null) }}><Trash2 />Delete</Btn>
        </div>}
      </Modal>

      <Modal open={removing !== null} onClose={() => setRemoving(null)} title="Delete entry?">
        <p className="mb-4 text-sm text-muted-foreground"><b className="text-foreground">{removing?.title}</b> · {fmt(Math.abs(removing?.amount ?? 0))} will be removed for good, and balances will update.</p>
        <div className="flex gap-2">
          <Btn variant="soft" className="flex-1" onClick={() => setRemoving(null)}>Keep it</Btn>
          <Btn variant="danger" className="flex-1" disabled={remove.isPending} onClick={() => removing && remove.mutate(removing)}>{remove.isPending ? 'Deleting…' : 'Delete'}</Btn>
        </div>
      </Modal>
    </Page>
  )
}
