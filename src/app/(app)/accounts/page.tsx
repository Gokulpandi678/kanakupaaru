'use client'
import { useState } from 'react'
import { ArrowLeftRight, Pencil, Plus } from 'lucide-react'
import { Btn, Chip, Empty, Field, Loading, LoadError, Modal, Page, Panel, Tile, Confirm } from '@/components/money/kit'
import { ACCOUNT_TYPES, AccountIcon, EntryRow, EntryTable, useCategoryEmoji } from '@/components/money/shared'
import { check, currentUserId, investmentReturns } from '@/lib/money'
import { createClient } from '@/lib/supabase/client'
import { useQuickAdd } from '@/lib/prefs'
import { useFormat, useMoney, useWrite } from '@/lib/use-money'
import type { Account } from '@/lib/supabase/types'
import { cn, todayISO } from '@/lib/utils'

export default function AccountsPage() {
  const { accounts, accountBalance, entries, data, loading, error } = useMoney()
  const emoji = useCategoryEmoji()
  const fmt = useFormat()
  const openEntry = useQuickAdd(s => s.open)
  const [editing, setEditing] = useState<Account | 'new' | null>(null)

  if (loading) return <Loading />
  if (error) return <LoadError error={error} />
  const byId = new Map(data.categories.map(c => [c.id, c]))
  const total = accounts.reduce((s, a) => s + (accountBalance.get(a.id) ?? 0), 0)

  return (
    <Page title="Accounts" subtitle={<>Total <b className="tnum text-foreground">{fmt(total)}</b></>} action={<Btn onClick={() => setEditing('new')}><Plus />Add account</Btn>}>
      {accounts.length === 0 && <Panel><Empty icon="🏦" title="No accounts yet" hint="Add your bank, cash and cards with what's in them today." action={<Btn onClick={() => setEditing('new')}>Add account</Btn>} /></Panel>}
      {accounts.length > 1 && <Btn variant="soft" onClick={() => openEntry({ kind: 'transfer' })}><ArrowLeftRight />Move money</Btn>}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {accounts.map(a => {
          const balance = accountBalance.get(a.id) ?? 0
          const returns = a.type === 'investment' ? investmentReturns(entries.filter(e => e.accountId === a.id)) : 0
          return (
            <Panel key={a.id}>
              <div className="flex items-center gap-3">
                <Tile className="hidden sm:flex"><AccountIcon type={a.type} /></Tile>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{a.name}</p>
                  <p className="text-xs text-muted-foreground">{ACCOUNT_TYPES[a.type as keyof typeof ACCOUNT_TYPES]?.label ?? a.type}</p>
                </div>
                <button type="button" aria-label={`Edit ${a.name}`} onClick={() => setEditing(a)} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></button>
              </div>
              <p className={cn('tnum mt-1.5 text-xl font-extrabold', balance < 0 && 'text-negative')}>{fmt(balance)}</p>
              {returns !== 0 && <p className={cn('tnum text-xs font-semibold', returns < 0 ? 'text-negative' : 'text-positive')}>{returns > 0 ? 'Gain' : 'Loss'} so far {fmt(Math.abs(returns))}</p>}
              <div className="mt-2 flex gap-2">
                {a.type === 'investment' ? (
                  <Btn variant="soft" className="h-8 flex-1" onClick={() => openEntry({ kind: 'gain', accountId: a.id })}>Update balance</Btn>
                ) : (
                  <>
                    <Btn variant="soft" className="h-8 flex-1" onClick={() => openEntry({ kind: 'expense', accountId: a.id })}>Spend</Btn>
                    <Btn variant="soft" className="h-8 flex-1" onClick={() => openEntry({ kind: 'income', accountId: a.id })}>Add</Btn>
                  </>
                )}
              </div>
            </Panel>
          )
        })}
      </div>
      {entries.length > 0 && (
        <Panel title="Recent account activity">
          <div className="divide-y md:hidden">
            {entries.slice(0, 15).map(e => <EntryRow key={e.key} entry={e} emoji={emoji(byId.get(e.categoryId!))} />)}
          </div>
          <div className="hidden md:block"><EntryTable entries={entries.slice(0, 30)} categories={byId} emoji={emoji} /></div>
        </Panel>
      )}
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'New account' : 'Edit account'}>
        {editing && <AccountForm account={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>
    </Page>
  )
}

function AccountForm({ account, onDone }: { account: Account | null; onDone: () => void }) {
  const [name, setName] = useState(account?.name ?? '')
  const [type, setType] = useState(account?.type ?? 'bank')
  const [opening, setOpening] = useState(account ? String(account.opening_balance / 100) : '')
  const paise = Math.round((Number(opening) || 0) * 100)

  const save = useWrite(async (archived: boolean) => {
    const db = createClient().from('accounts')
    const patch = { name: name.trim(), type, opening_balance: paise, archived }
    const { error } = account
      ? await db.update(patch).eq('id', account.id)
      : await db.insert({ ...patch, user_id: await currentUserId(), opening_date: todayISO() })
    check(error)
  }, onDone)

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (name.trim() && !save.isPending) save.mutate(false) }}>
      <div className="flex flex-wrap gap-2">
        {Object.entries(ACCOUNT_TYPES).map(([id, t]) => <Chip key={id} active={type === id} onClick={() => setType(id)}><t.icon className="size-4" />{t.label}</Chip>)}
      </div>
      <Field label="Name"><input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. HDFC Savings" className="field" /></Field>
      <Field label={account ? 'Opening balance (₹)' : 'Money in it today (₹)'}><input inputMode="decimal" value={opening} onChange={e => setOpening(e.target.value)} placeholder="0" className="field tnum" /></Field>
      <Btn type="submit" className="w-full" disabled={!name.trim() || save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Btn>
      {account && (
        <Confirm title="Archive account?" message="It will be hidden from your accounts. Past entries are kept." action="Archive" onConfirm={() => save.mutate(true)}>
          {ask => <Btn variant="danger" className="w-full" disabled={save.isPending} onClick={ask}>Archive account</Btn>}
        </Confirm>
      )}
    </form>
  )
}
