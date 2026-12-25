'use client'
import { useState } from 'react'
import { check, currentUserId } from '@/lib/money'
import { createClient } from '@/lib/supabase/client'
import { usePrefs } from '@/lib/prefs'
import { useFormat, useMoney, useWrite } from '@/lib/use-money'
import { parsePaise, todayISO } from '@/lib/utils'
import { toast } from '@/components/ui/toast'
import { Btn, Chip, Field, Modal } from './kit'

export interface SettleTarget { id: number; name: string; balance: number }

/** Full amount, last-used account and today are filled in, so settling is one tap. */
export function SettleModal({ person, onClose, onSaved }: { person: SettleTarget | null; onClose: () => void; onSaved?: () => void }) {
  return (
    <Modal open={person !== null} onClose={onClose} title={person ? `Settle up with ${person.name}` : ''}>
      {person && <SettleForm person={person} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  )
}

function SettleForm({ person, onClose, onSaved }: { person: SettleTarget; onClose: () => void; onSaved?: () => void }) {
  const { accounts } = useMoney()
  const { lastAccountId } = usePrefs()
  const fmt = useFormat()
  const owesMe = person.balance > 0
  const [amount, setAmount] = useState(String(Math.abs(person.balance) / 100))
  const [picked, setPicked] = useState<number | null>(null)
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const accountId = accounts.find(a => a.id === (picked ?? lastAccountId))?.id ?? accounts[0]?.id ?? null
  const paise = parsePaise(amount)

  const settle = useWrite(async () => {
    const { error } = await createClient().from('settlements').insert({
      user_id: await currentUserId(), date, person_id: person.id, account_id: accountId,
      amount: paise, direction: owesMe ? 'received' : 'paid', kind: 'cash', note: note.trim(),
    })
    check(error)
  }, () => { toast.add({ type: 'success', title: 'Settlement recorded', description: fmt(paise) }); onSaved?.(); onClose() })

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (paise > 0 && accountId && !settle.isPending) settle.mutate() }}>
      <p className="text-sm text-muted-foreground">{owesMe ? `${person.name} is paying you back.` : `You are paying ${person.name}.`}</p>
      <Field label="Amount (₹)"><input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} className="field tnum text-2xl! font-bold" /></Field>
      <div>
        <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{owesMe ? 'Received in' : 'Paid from'}</p>
        <div className="flex flex-wrap gap-2">
          {accounts.map(a => <Chip key={a.id} active={a.id === accountId} onClick={() => setPicked(a.id)}>{a.name}</Chip>)}
          {accounts.length === 0 && <p className="text-sm text-muted-foreground">Add an account first.</p>}
        </div>
      </div>
      <div className="flex gap-2">
        <input type="date" aria-label="Date" value={date} onChange={e => e.target.value && setDate(e.target.value)} className="field" />
        <input aria-label="Note" value={note} onChange={e => setNote(e.target.value)} placeholder="Note (UPI, cash…)" className="field" />
      </div>
      <Btn type="submit" className="w-full" disabled={!paise || !accountId || settle.isPending}>{settle.isPending ? 'Saving…' : 'Record settlement'}</Btn>
    </form>
  )
}
