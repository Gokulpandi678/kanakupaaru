'use client'
import { useState } from 'react'
import { Btn, Chip } from '@/components/money/kit'
import { useCategoryEmoji } from '@/components/money/shared'
import { toast } from '@/components/ui/toast'
import { call, saveLink, useGroupAction } from '@/lib/groups'
import { usePrefs } from '@/lib/prefs'
import { useMoney } from '@/lib/use-money'

/** The account offered first: the one used last, as everywhere else in the app. */
export function useDefaultAccount() {
  const { accounts } = useMoney()
  const lastAccountId = usePrefs(s => s.lastAccountId)
  return accounts.find(a => a.id === lastAccountId)?.id ?? accounts[0]?.id ?? null
}

export function AccountPicker({ label, value, onChange }: { label: string; value: number | null; onChange: (id: number | null) => void }) {
  const { accounts } = useMoney()
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{label} <span className="font-normal">· only you see this</span></p>
      {accounts.length === 0 ? <p className="text-sm text-muted-foreground">Add an account under Accounts to update its balance.</p> : (
        <div className="flex flex-wrap gap-2">
          {accounts.map(a => <Chip key={a.id} active={a.id === value} onClick={() => onChange(a.id)}>{a.name}</Chip>)}
          <Chip active={value === null} onClick={() => onChange(null)}>Don&apos;t track</Chip>
        </div>
      )}
    </div>
  )
}

export function CategoryPicker({ value, onChange }: { value: number | null; onChange: (id: number | null) => void }) {
  const { categories } = useMoney()
  const emoji = useCategoryEmoji()
  const expense = categories.filter(c => c.kind === 'expense')
  if (!expense.length) return null
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Your category <span className="font-normal">· for your share</span></p>
      <div className="no-scrollbar flex gap-2 overflow-x-auto py-0.5">
        {expense.map(c => <Chip key={c.id} active={c.id === value} onClick={() => onChange(c.id === value ? null : c.id)}>{emoji(c)} {c.name}</Chip>)}
      </div>
    </div>
  )
}

export interface MySide {
  kind: 'expense' | 'payment'
  id: number
  /** Null when no money of yours moved, so there is no account to choose */
  accountLabel: string | null
  /** Undefined until you have chosen; null means you chose not to track it */
  accountId: number | null | undefined
  categoryId: number | null
  hint: string
  /** How the expense was divided */
  split?: { name: string; amount: string }[]
  /** Also confirm the payment as received */
  confirm?: boolean
}

/** Your private side of a group entry: which account, and which category. */
export function MySideForm({ side, onDone }: { side: MySide; onDone: () => void }) {
  const fallback = useDefaultAccount()
  const { categories } = useMoney()
  const [account, setAccount] = useState(side.accountId)
  const [category, setCategory] = useState(side.categoryId)
  const accountId = side.accountLabel ? (account === undefined ? fallback : account) : null

  const save = useGroupAction(async () => {
    if (side.confirm) await call('answer_settlement', { p_id: side.id, p_accept: true })
    await saveLink(side.kind, side.id, accountId, category)
    if (accountId) usePrefs.getState().set({ lastAccountId: accountId })
  }, () => { toast.add({ type: 'success', title: side.confirm ? 'Payment confirmed' : 'Saved' }); onDone() })

  // With no account and no category to pick, there is nothing to save
  const hasChoice = side.confirm || !!side.accountLabel || (side.kind === 'expense' && categories.some(c => c.kind === 'expense'))

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!hasChoice) onDone(); else if (!save.isPending) save.mutate() }}>
      <p className="text-sm text-muted-foreground">{side.hint}</p>
      {side.split && (
        <ul className="divide-y rounded-xl border px-3 text-sm">
          {side.split.map((s, i) => <li key={i} className="flex justify-between gap-2 py-1.5"><span className="truncate">{s.name}</span><b className="tnum">{s.amount}</b></li>)}
        </ul>
      )}
      {side.accountLabel && <AccountPicker label={side.accountLabel} value={accountId} onChange={setAccount} />}
      {side.kind === 'expense' && <CategoryPicker value={category} onChange={setCategory} />}
      <Btn type="submit" className="w-full" disabled={save.isPending}>{save.isPending ? 'Saving…' : side.confirm ? 'Yes, I received it' : hasChoice ? 'Save' : 'Close'}</Btn>
    </form>
  )
}
