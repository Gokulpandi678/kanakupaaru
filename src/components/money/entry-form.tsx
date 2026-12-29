'use client'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Users } from 'lucide-react'
import { accountBalances, check, createEntry, currentUserId, splitShares, updateEntry, type NewEntry } from '@/lib/money'
import { createClient } from '@/lib/supabase/client'
import { useFormat, useMoney, useWrite } from '@/lib/use-money'
import { usePrefs, type EntryDraft, type EntryKind } from '@/lib/prefs'
import { cn, localISO, parsePaise, todayISO } from '@/lib/utils'
import { toast } from '@/components/ui/toast'
import { Btn, Chip, Empty, Segmented } from './kit'
import { guessEmoji, useCategoryEmoji, AccountIcon } from './shared'
import Link from 'next/link'

const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return localISO(d) }

export function EntryForm({ draft, onDone }: { draft: EntryDraft; onDone: () => void }) {
  const money = useMoney()
  const { data, loading } = money
  const editing = draft.edit
  // An edited entry may use something archived since: keep it pickable so saving does not move the money
  const used = <T extends { id: number; archived: boolean }>(active: T[], all: T[], ids: (number | null | undefined)[]) =>
    editing ? [...active, ...all.filter(x => x.archived && ids.includes(x.id))] : active
  const accounts = used(money.accounts, data.accounts, [draft.accountId, draft.toAccountId])
  const categories = used(money.categories, data.categories, [draft.categoryId])
  const people = used(money.people, data.people, [draft.personId, ...(draft.splitWith ?? [])])
  const { lastAccountId, set } = usePrefs()
  const emoji = useCategoryEmoji()
  const qc = useQueryClient()
  const fmt = useFormat()

  const [kind, setKind] = useState<EntryKind>(draft.kind ?? 'expense')
  const [direction, setDirection] = useState<'paid' | 'received'>(draft.direction ?? 'paid')
  const [personId, setPersonId] = useState<number | null>(draft.personId ?? null)
  const [remindOn, setRemindOn] = useState('')
  const [amount, setAmount] = useState(draft.amount ?? '')
  const [note, setNote] = useState(draft.note ?? '')
  const [date, setDate] = useState(draft.date ?? todayISO())
  const [pickedAccount, setAccount] = useState<number | null>(draft.accountId ?? null)
  const [pickedTo, setTo] = useState<number | null>(draft.toAccountId ?? null)
  const [categoryId, setCategory] = useState<number | null>(draft.categoryId ?? null)
  const [splitting, setSplitting] = useState(!!draft.splitWith?.length)
  const [splitWith, setSplitWith] = useState<number[]>(draft.splitWith ?? [])
  const [splitMode, setSplitMode] = useState<'equal' | 'exact'>(draft.splitMode ?? 'equal')
  const [typed, setTyped] = useState<Record<number, string>>(draft.typed ?? {}) // custom shares; key 0 is you
  const [adding, setAdding] = useState<'category' | 'person' | null>(null)
  const [newName, setNewName] = useState('')

  // Preselect the account you used last so most entries need no tap here.
  const accountId = accounts.find(a => a.id === (pickedAccount ?? lastAccountId))?.id ?? accounts[0]?.id ?? null
  const toOptions = accounts.filter(a => a.id !== accountId)
  const toId = toOptions.find(a => a.id === pickedTo)?.id ?? (toOptions.length === 1 ? toOptions[0].id : null)

  // Gain or loss: you type what the account holds, and the difference is what gets saved
  const investments = accounts.filter(a => a.type === 'investment')
  const investId = investments.find(a => a.id === pickedAccount)?.id ?? investments[0]?.id ?? null
  const before = investId === null ? 0 : accountBalances(
    { ...data, adjustments: data.adjustments.filter(a => editing?.source !== 'adjustment' || a.id !== editing.id) }, date,
  ).get(investId) ?? 0

  // Most-used categories first
  const uses = new Map<number, number>()
  data.allocations.forEach(a => { if (a.category_id) uses.set(a.category_id, (uses.get(a.category_id) ?? 0) + 1) })
  const shown = categories.filter(c => c.kind === kind).sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0))

  const paise = parsePaise(amount)
  const change = amount === '' ? 0 : paise - before
  const split = kind === 'expense' && splitting ? splitWith : []
  const needsCategory = split.length > 0 && !categoryId
  const fixed = splitMode === 'exact'
    ? Object.fromEntries(Object.entries(typed).filter(([, v]) => v !== '').map(([k, v]) => [k, parsePaise(v)]))
    : {}
  const { amounts, difference } = splitShares(paise, split, fixed)
  const badSplit = split.length > 0 && paise > 0 && (difference !== 0 || split.some(id => !amounts.get(id)))
  const ready = kind === 'gain'
    ? investId !== null && change !== 0
    : paise > 0 && accountId !== null && (kind !== 'transfer' || toId !== null) && (kind !== 'lend' || personId !== null) && !needsCategory && !badSplit

  const undoWrite = useWrite((undo: () => Promise<void>) => undo())
  const save = useWrite(createEntry, undo => {
    toast.add({
      type: 'success',
      title: `${{ expense: 'Expense', income: 'Income', transfer: 'Transfer', lend: direction === 'paid' ? 'Money given' : 'Money received', gain: change < 0 ? 'Loss' : 'Gain' }[kind]} saved`,
      description: fmt(kind === 'gain' ? Math.abs(change) : paise),
      actionProps: { children: 'Undo', onClick: () => undoWrite.mutate(undo) },
    })
  })

  const update = useWrite((e: NewEntry) => updateEntry(editing!.id, e), () => {
    toast.add({ type: 'success', title: 'Entry updated', description: fmt(kind === 'gain' ? Math.abs(change) : paise) })
    onDone()
  })
  const saving = save.isPending || update.isPending

  const quickCreate = useWrite(async (what: 'category' | 'person') => {
    const supabase = createClient()
    const user_id = await currentUserId()
    const name = newName.trim()
    const res = what === 'category'
      ? await supabase.from('categories').insert({ user_id, name, kind, archived: false }).select().single()
      : await supabase.from('people').insert({ user_id, name, phone: null, archived: false }).select().single()
    check(res.error)
    return res.data!.id as number
  }, (id, what) => {
    if (what === 'category') setCategory(id)
    else if (kind === 'lend') setPersonId(id)
    else setSplitWith(s => [...s, id])
    setAdding(null)
    setNewName('')
  })

  const addReminder = useWrite(async (e: Extract<NewEntry, { kind: 'lend' }>) => {
    const { error } = await createClient().from('reminders').insert({
      user_id: await currentUserId(), kind: e.direction === 'paid' ? 'collect' : 'pay', amount: e.amount,
      person_id: e.personId, title: e.note, due_date: remindOn, start_date: remindOn,
    })
    check(error)
    await qc.invalidateQueries({ queryKey: ['reminders'] })
  })

  function submit(another: boolean) {
    if (!ready || saving) return
    const entry: NewEntry = kind === 'gain'
      ? { kind, date, amount: change, note: note.trim(), accountId: investId! }
      : kind === 'lend'
      ? { kind, date, amount: paise, note: note.trim(), accountId: accountId!, personId: personId!, direction }
      : kind === 'transfer'
      ? { kind, date, amount: paise, note: note.trim(), accountId: accountId!, toAccountId: toId! }
      : { kind, date, amount: paise, note: note.trim(), accountId: accountId!, categoryId, splitMode, shares: split.map(personId => ({ personId, amount: amounts.get(personId)! })) }
    if (editing) return update.mutate(entry)
    if (kind !== 'gain') set({ lastAccountId: accountId })
    save.mutate(entry, {
      onSuccess: () => {
        if (entry.kind === 'lend' && remindOn) addReminder.mutate(entry)
        setRemindOn('')
        if (!another) return onDone()
        setAmount(''); setNote(''); setCategory(null); setSplitWith([]); setTyped({})
        document.getElementById('entry-amount')?.focus()
      },
    })
  }

  if (!loading && accounts.length === 0) {
    return <Empty icon="🏦" title="Add an account first" hint="Every entry needs somewhere for the money to come from, like your bank or cash." action={<Link href="/accounts" onClick={onDone}><Btn>Add account</Btn></Link>} />
  }

  const inlineAdd = (what: 'category' | 'person') => adding === what ? (
    <span className="flex gap-1">
      <input
        autoFocus
        aria-label={`New ${what} name`}
        value={newName}
        onChange={e => setNewName(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (newName.trim() && !quickCreate.isPending) quickCreate.mutate(what) } }}
        placeholder={what === 'category' ? 'Category name' : 'Name'}
        className="field h-10! w-36 rounded-full!"
      />
      <Btn variant="soft" className="h-10 rounded-full" disabled={!newName.trim() || quickCreate.isPending} onClick={() => quickCreate.mutate(what)}>Add</Btn>
    </span>
  ) : (
    <Chip className="border-dashed text-muted-foreground" onClick={() => { setAdding(what); setNewName('') }}><Plus className="size-4" />New</Chip>
  )

  const accountPicker = (label: string, list: typeof accounts, value: number | null, onPick: (id: number) => void) => (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-2">
        {list.map(a => <Chip key={a.id} active={value === a.id} onClick={() => onPick(a.id)}><span className="[&_svg]:size-4"><AccountIcon type={a.type} /></span>{a.name}</Chip>)}
        {list.length === 0 && <p className="text-sm text-muted-foreground">Add a second account to transfer between them.</p>}
      </div>
    </div>
  )

  return (
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); submit(false) }}>
      <Segmented value={kind} className="[&>button]:px-1 [&>button]:text-xs sm:[&>button]:text-sm"
        // The typed number means a balance for gain/loss and an amount elsewhere, so it does not carry over
        onChange={k => { if ((k === 'gain') !== (kind === 'gain')) setAmount(''); setKind(k); setCategory(null) }}
        options={[{ value: 'expense' as const, label: 'Expense' }, { value: 'income' as const, label: 'Income' }, { value: 'transfer' as const, label: 'Transfer' }, { value: 'lend' as const, label: 'Give / Take' }, ...(investments.length || kind === 'gain' ? [{ value: 'gain' as const, label: 'Gain / Loss' }] : [])]
          .filter(o => !editing || (editing.source === 'transaction' ? o.value === 'expense' || o.value === 'income' : o.value === draft.kind))} />

      {kind === 'gain' && <p className="text-center text-xs font-semibold text-muted-foreground">What is in the account now? Count cash plus shares at the price you paid.</p>}

      {kind === 'lend' && (
        <>
          <Segmented value={direction} onChange={setDirection} options={[{ value: 'paid', label: '↗ I gave money' }, { value: 'received', label: '↙ I got money' }]} />
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{direction === 'paid' ? 'To whom' : 'From whom'}</p>
            <div className="flex max-h-28 flex-wrap gap-2 overflow-y-auto p-0.5">
              {people.map(p => <Chip key={p.id} active={personId === p.id} onClick={() => setPersonId(p.id)}>{p.name}</Chip>)}
              {inlineAdd('person')}
            </div>
          </div>
        </>
      )}

      <label className="flex items-center justify-center gap-2 rounded-2xl bg-muted py-2.5">
        <span className="text-3xl font-bold text-muted-foreground">₹</span>
        <input
          id="entry-amount"
          aria-label={kind === 'gain' ? 'Current balance in rupees' : 'Amount in rupees'}
          autoFocus
          inputMode="decimal"
          value={amount}
          onChange={e => { const v = e.target.value.replace(/,/g, ''); if (/^\d*(\.\d{0,2})?$/.test(v)) setAmount(v) }}
          placeholder="0"
          size={Math.max(amount.length, 1)}
          className="tnum max-w-[14rem] bg-transparent text-4xl font-extrabold outline-none"
        />
      </label>

      {kind === 'gain' && (investId === null
        ? <p className="text-center text-sm text-muted-foreground">Add an Investment account first.</p>
        : (
          <p aria-live="polite" className="text-center text-sm text-muted-foreground">
            Balance in this app: <b className="tnum">{before < 0 ? '−' : ''}{fmt(Math.abs(before))}</b>
            {amount !== '' && (change === 0 ? ' · no change' : <b className={cn('tnum block', change < 0 ? 'text-negative' : 'text-positive')}>{change < 0 ? 'Loss' : 'Gain'} of {fmt(Math.abs(change))}</b>)}
          </p>
        ))}

      {(kind === 'expense' || kind === 'income') && (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Category</p>
          <div className="flex max-h-[7.8rem] flex-wrap md:max-h-28 gap-1.5 overflow-y-auto p-0.5">
            {shown.map(c => <Chip key={c.id} active={categoryId === c.id} onClick={() => setCategory(categoryId === c.id ? null : c.id)}>{emoji(c)} {c.name}</Chip>)}
            {inlineAdd('category')}
          </div>
          {adding === 'category' && newName && <p className="mt-1 text-xs text-muted-foreground">Icon: {guessEmoji(newName)} (change it later in Categories)</p>}
        </div>
      )}

      {kind === 'gain'
        ? accountPicker('Investment account', investments, investId, setAccount)
        : accountPicker(kind === 'income' || (kind === 'lend' && direction === 'received') ? 'Into' : 'From', accounts, accountId, setAccount)}
      {kind === 'transfer' && accountPicker('To', toOptions, toId, setTo)}

      <div className="flex flex-wrap items-center gap-2">
        <Chip active={date === todayISO()} onClick={() => setDate(todayISO())}>Today</Chip>
        <Chip active={date === yesterday()} onClick={() => setDate(yesterday())}>Yesterday</Chip>
        <input type="date" aria-label="Date" value={date} max={todayISO()} onChange={e => e.target.value && setDate(e.target.value)} className="field h-10! w-auto! flex-1 rounded-full!" />
      </div>

      <input aria-label="Note" value={note} onChange={e => setNote(e.target.value)} placeholder="Note (optional)" className="field" />

      {kind === 'lend' && !editing && (
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold whitespace-nowrap">{direction === 'paid' ? 'Remind me to collect' : 'Remind me to return'}</span>
          <input type="date" aria-label="Reminder date (optional)" value={remindOn} min={todayISO()} onChange={e => setRemindOn(e.target.value)} className="field h-10! min-w-0 flex-1" />
        </div>
      )}

      {kind === 'expense' && (
        <div className="rounded-2xl border p-3">
          <button type="button" aria-expanded={splitting} onClick={() => setSplitting(!splitting)} className="flex w-full items-center gap-2 text-sm font-semibold">
            <Users className="size-4" /> Split this bill
            <span className="ml-auto text-xs font-medium text-muted-foreground">{splitting ? 'Cancel split' : 'Equal or custom amounts'}</span>
          </button>
          {splitting && (
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                {people.map(p => <Chip key={p.id} active={splitWith.includes(p.id)} onClick={() => setSplitWith(s => s.includes(p.id) ? s.filter(x => x !== p.id) : [...s, p.id])}>{p.name}</Chip>)}
                {inlineAdd('person')}
              </div>
              {split.length > 0 && (
                <>
                  <Segmented value={splitMode} onChange={setSplitMode} options={[{ value: 'equal', label: 'Equally' }, { value: 'exact', label: 'Unequally' }]} />
                  <ul className="divide-y">
                    {[0, ...split].map(id => {
                      const name = id === 0 ? 'Your share' : people.find(p => p.id === id)?.name ?? ''
                      return (
                        <li key={id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                          <span className="min-w-0 truncate font-medium">{name}</span>
                          {splitMode === 'exact' ? (
                            <input inputMode="decimal" aria-label={`${name} in rupees`} value={typed[id] ?? ''} placeholder={String((amounts.get(id) ?? 0) / 100)}
                              onChange={e => { const v = e.target.value; if (/^\d*(\.\d{0,2})?$/.test(v)) setTyped(t => ({ ...t, [id]: v })) }}
                              className="field tnum h-9! w-28! shrink-0 text-right" />
                          ) : <b className="tnum">{fmt(amounts.get(id) ?? 0)}</b>}
                        </li>
                      )
                    })}
                  </ul>
                  {splitMode === 'exact' && !badSplit && <p className="text-xs text-muted-foreground">Type only the amounts you know. Blank ones share the rest.</p>}
                  {badSplit && <p role="alert" className="text-sm text-negative">{difference > 0 ? `${fmt(difference)} is not assigned yet.` : difference < 0 ? `Shares are ${fmt(-difference)} more than the bill.` : 'Each person needs a share above zero.'}</p>}
                </>
              )}
              {needsCategory && <p className="text-sm text-warning">Pick a category for your share.</p>}
            </div>
          )}
        </div>
      )}

      <div className="sticky bottom-0 flex gap-2 bg-popover pt-2">
        {!editing && <Btn variant="soft" disabled={!ready || saving} onClick={() => submit(true)}>Save & add another</Btn>}
        <Btn type="submit" className="flex-1" disabled={!ready || saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Save'}</Btn>
      </div>
    </form>
  )
}
