'use client'
import { useState } from 'react'
import { Btn, Chip, Confirm, Segmented } from '@/components/money/kit'
import { toast } from '@/components/ui/toast'
import { call, equalShares, saveLink, useGroupAction, type Expense, type Group } from '@/lib/groups'
import { usePrefs } from '@/lib/prefs'
import { useFormat } from '@/lib/use-money'
import { cn, parsePaise, todayISO } from '@/lib/utils'
import { AccountPicker, CategoryPicker, useDefaultAccount } from './account-link'
import { Face } from './bits'

/** Add or change a group expense. Equal split by default: tap a face to leave someone out. */
export function ExpenseForm({ group, expense, onDone }: { group: Group; expense: Expense | null; onDone: () => void }) {
  const fmt = useFormat()
  const everyone = group.members.map(m => m.id)
  const [amount, setAmount] = useState(expense ? String(expense.amount / 100) : '')
  const [note, setNote] = useState(expense?.note ?? '')
  const [date, setDate] = useState(expense?.spent_on ?? todayISO())
  const [paidBy, setPaidBy] = useState(expense?.paid_by ?? group.me.id)
  const [mode, setMode] = useState<'equal' | 'exact'>(expense?.split_mode ?? 'equal')
  const [among, setAmong] = useState<number[]>(expense ? expense.shares.map(s => s.member_id) : everyone)
  const [exact, setExact] = useState<Record<number, string>>(() =>
    Object.fromEntries((expense?.shares ?? []).map(s => [s.member_id, String(s.amount / 100)])))

  const link = expense ? group.links.expense.get(expense.id) : undefined
  const fallback = useDefaultAccount()
  // undefined: not chosen yet, so your usual account is offered. null: you chose not to track it.
  const [account, setAccount] = useState<number | null | undefined>(link?.account_id)
  const [category, setCategory] = useState(link?.category_id ?? null)
  const accountId = paidBy !== group.me.id ? null : account === undefined ? fallback : account

  const total = parsePaise(amount)
  const chosen = everyone.filter(id => among.includes(id))
  const shares = mode === 'equal'
    ? (chosen.length ? equalShares(total, chosen) : [])
    : everyone.map(member => ({ member, amount: parsePaise(exact[member] ?? '') })).filter(s => s.amount > 0)
  const remaining = total - shares.reduce((sum, s) => sum + s.amount, 0)
  const ready = total > 0 && note.trim() !== '' && shares.length > 0 && remaining === 0

  const save = useGroupAction(async () => {
    const id = await call<number>('save_group_expense', {
      p_group: group.id, p_expense: expense?.id ?? null, p_paid_by: paidBy, p_amount: total,
      p_note: note.trim(), p_date: date, p_mode: mode, p_shares: shares,
    })
    // The expense is saved by now: failing here must not invite a second, duplicate save
    try {
      await saveLink('expense', id, accountId, category)
      if (accountId) usePrefs.getState().set({ lastAccountId: accountId })
    } catch {
      toast.add({ type: 'error', title: 'Expense saved, account not linked', description: 'Open the expense to choose it again.' })
    }
  }, onDone)
  const remove = useGroupAction(() => call('delete_group_expense', { p_expense: expense!.id }), onDone)

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (ready && !save.isPending) save.mutate() }}>
      <label className="flex items-baseline justify-center gap-1 border-b py-2">
        <span className="text-2xl font-bold text-muted-foreground">₹</span>
        <input autoFocus={!expense} inputMode="decimal" aria-label="Amount in rupees" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0"
          className="tnum w-44 bg-transparent text-center text-4xl font-extrabold outline-none" />
      </label>
      <div className="flex gap-2">
        <input maxLength={80} aria-label="What was it for?" value={note} onChange={e => setNote(e.target.value)} placeholder="What was it for?" className="field" />
        <input type="date" aria-label="Date" value={date} onChange={e => e.target.value && setDate(e.target.value)} className="field w-46! shrink-0" />
      </div>

      <div>
        <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Who paid?</p>
        <div className="flex flex-wrap gap-2">
          {group.members.map(m => <Chip key={m.id} active={m.id === paidBy} onClick={() => setPaidBy(m.id)}>{m.id === group.me.id ? 'You' : m.display_name}</Chip>)}
        </div>
      </div>

      <div className="space-y-2">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'equal', label: 'Split equally' }, { value: 'exact', label: 'Exact amounts' }]} />
        {mode === 'equal' ? (
          <div className="flex flex-wrap justify-center gap-1">
            {group.members.map(m => {
              const on = among.includes(m.id)
              return (
                <button key={m.id} type="button" aria-pressed={on} onClick={() => setAmong(on ? among.filter(id => id !== m.id) : [...among, m.id])}
                  className={cn('flex w-19 flex-col items-center gap-0.5 rounded-xl border p-2 text-xs transition active:scale-95', on ? 'border-primary bg-accent' : 'border-transparent opacity-70')}>
                  <Face id={m.id} name={m.display_name} faded={!on} />
                  <span className="w-full truncate font-semibold">{m.id === group.me.id ? 'You' : m.display_name}</span>
                  <span className="tnum text-muted-foreground">{on ? fmt(shares.find(s => s.member === m.id)?.amount ?? 0) : 'left out'}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="space-y-1.5">
            {group.members.map(m => (
              <label key={m.id} className="flex items-center gap-2.5">
                <Face id={m.id} name={m.display_name} className="size-8" />
                <span className="min-w-0 flex-1 truncate font-semibold">{m.id === group.me.id ? 'You' : m.display_name}</span>
                <input inputMode="decimal" value={exact[m.id] ?? ''} onChange={e => setExact({ ...exact, [m.id]: e.target.value })} placeholder="0" className="field tnum w-28! text-right" />
              </label>
            ))}
            <p role="status" className={cn('text-right text-sm font-semibold', remaining === 0 ? 'text-positive' : 'text-negative')}>
              {remaining === 0 ? 'Adds up' : remaining > 0 ? `${fmt(remaining)} left to assign` : `${fmt(-remaining)} too much`}
            </p>
          </div>
        )}
      </div>

      {paidBy === group.me.id && <AccountPicker label="Paid from" value={accountId} onChange={setAccount} />}
      <CategoryPicker value={category} onChange={setCategory} />

      <div className="flex gap-2">
        {expense && (
          <Confirm title="Delete expense?" message="It disappears for everyone in the group and balances change." action="Delete" onConfirm={() => remove.mutate()}>
            {ask => <Btn variant="danger" onClick={ask}>Delete</Btn>}
          </Confirm>
        )}
        <Btn type="submit" className="flex-1" disabled={!ready || save.isPending}>{save.isPending ? 'Saving…' : expense ? 'Save changes' : 'Add expense'}</Btn>
      </div>
    </form>
  )
}
