'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, Pencil, Plus } from 'lucide-react'
import { Btn, Confirm, Empty, Field, Modal, Panel, Segmented } from '@/components/money/kit'
import { call, myShare, saveLink, useGroupAction, type Debt, type Expense, type Group, type GroupSettlement, type Member } from '@/lib/groups'
import { toast } from '@/components/ui/toast'
import { usePrefs } from '@/lib/prefs'
import { useFormat, useMoney } from '@/lib/use-money'
import { cn, formatDate, parsePaise } from '@/lib/utils'
import { AccountPicker, MySideForm, useDefaultAccount, type MySide } from './account-link'
import { Face, FaceStack } from './bits'
import { ExpenseForm } from './expense-form'
import { InvitePanel } from './invite-panel'
import { RenameForm } from './rename'

type Tab = 'balances' | 'expenses' | 'people'

export function GroupDetail({ group }: { group: Group }) {
  const fmt = useFormat()
  const [tab, setTab] = useState<Tab>('expenses')
  const [editing, setEditing] = useState<Expense | 'new' | null>(null)
  const [paying, setPaying] = useState<Debt | null>(null)
  const [side, setSide] = useState<MySide | null>(null)
  const mine = group.balance.get(group.me.id) ?? 0
  const name = (id: number) => id === group.me.id ? 'You' : group.everyone.get(id)?.display_name ?? 'Someone'
  const waiting = group.members.filter(m => !m.user_id)
  const owner = group.me.role === 'owner'

  return (
    <div className="mx-auto w-full max-w-2xl space-y-3">
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-(--hero-from) to-(--hero-to) p-4 text-white">
        <span aria-hidden="true" className="absolute -top-3 -right-2 text-8xl opacity-20">{group.emoji}</span>
        <p className="text-sm text-white/80">{mine > 0 ? 'Friends owe you' : mine < 0 ? 'You owe the group' : 'You are all settled'}</p>
        <p className="tnum text-4xl font-extrabold tracking-tight">{fmt(Math.abs(mine))}</p>
        <div className="mt-3 flex items-end justify-between gap-2">
          <p className="text-xs text-white/75">Your share of spending <b className="tnum text-white">{fmt(myShare(group))}</b></p>
          <FaceStack people={group.members} />
        </div>
      </section>

      <Btn className="w-full" onClick={() => setEditing('new')}><Plus />Add group expense</Btn>

      {owner && waiting.length > 0 && tab !== 'people' && (
        <button type="button" onClick={() => setTab('people')} className="w-full rounded-xl border border-dashed border-primary bg-accent px-3 py-2 text-left text-sm font-semibold text-accent-foreground">
          {waiting.length === 1 ? `${waiting[0].display_name} has not joined yet.` : `${waiting.length} friends have not joined yet.`} Send them the link →
        </button>
      )}

      <Segmented value={tab} onChange={setTab} options={[{ value: 'expenses', label: 'Expenses' }, { value: 'balances', label: 'Balances' }, { value: 'people', label: 'Members' }]} />

      {tab === 'balances' && <Balances group={group} name={name} onPay={setPaying} onSide={setSide} />}
      {tab === 'expenses' && <Expenses group={group} name={name} onEdit={setEditing} onSide={setSide} />}
      {tab === 'people' && <>
        {owner && <InvitePanel group={group} />}
        <People group={group} />
      </>}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'New group expense' : 'Edit expense'}>
        {editing !== null && <ExpenseForm group={group} expense={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>
      <Modal open={paying !== null} onClose={() => setPaying(null)} title="Settle up">
        {paying && <PayForm group={group} debt={paying} name={name} onDone={() => setPaying(null)} />}
      </Modal>
      <Modal open={side !== null} onClose={() => setSide(null)} title={side?.confirm ? 'Confirm payment' : 'Your side'}>
        {side && <MySideForm side={side} onDone={() => setSide(null)} />}
      </Modal>
    </div>
  )
}

function Balances({ group, name, onPay, onSide }: { group: Group; name: (id: number) => string; onPay: (d: Debt) => void; onSide: (s: MySide) => void }) {
  const fmt = useFormat()
  const { accounts } = useMoney()
  /** The sheet for choosing where one of your payments went through */
  const paymentSide = (s: GroupSettlement, confirm = false): MySide => {
    const received = s.to_member === group.me.id
    return {
      kind: 'payment', id: s.id, confirm, categoryId: null, accountId: group.links.payment.get(s.id)?.account_id,
      accountLabel: received ? 'Received in' : 'Paid from',
      hint: received ? `${fmt(s.amount)} from ${name(s.from_member)}.` : `${fmt(s.amount)} to ${name(s.to_member)}.`,
    }
  }
  const answer = useGroupAction((v: { id: number; accept: boolean }) => call('answer_settlement', { p_id: v.id, p_accept: v.accept }))
  const me = group.me.id
  const owner = group.me.role === 'owner'
  const joined = (id: number) => group.everyone.get(id)?.user_id != null
  const pending = group.settlements.filter(s => s.status === 'pending')
  const done = group.settlements.filter(s => s.status === 'confirmed')
  const open = group.debts.filter(d => !pending.some(p => p.from_member === d.from && p.to_member === d.to))
  const biggest = Math.max(1, ...group.members.map(m => Math.abs(group.balance.get(m.id) ?? 0)))

  const flow = (from: number, to: number, amount: number) => (
    <div className="flex items-center gap-2">
      <Face id={from} name={group.everyone.get(from)?.display_name ?? '?'} />
      <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
      <Face id={to} name={group.everyone.get(to)?.display_name ?? '?'} />
      <p className="min-w-0 flex-1 text-sm">
        <span className="block truncate">{name(from)} → {name(to)}</span>
        <b className={cn('tnum text-base', from === me ? 'text-negative' : to === me ? 'text-positive' : '')}>{fmt(amount)}</b>
      </p>
    </div>
  )

  return (
    <>
      {pending.length > 0 && (
        <Panel title="Waiting for confirmation">
          {pending.map((s: GroupSettlement) => (
            <div key={s.id} className="space-y-2 border-t py-2 first:border-0">
              {flow(s.from_member, s.to_member, s.amount)}
              {s.to_member === me ? (
                <div className="flex gap-2">
                  <Btn variant="soft" className="flex-1" disabled={answer.isPending} onClick={() => answer.mutate({ id: s.id, accept: false })}>I did not get it</Btn>
                  <Btn className="flex-1" disabled={answer.isPending} onClick={() => onSide(paymentSide(s, true))}><Check />Yes, received</Btn>
                </div>
              ) : s.from_member === me || owner ? (
                <Btn variant="ghost" className="w-full" disabled={answer.isPending} onClick={() => answer.mutate({ id: s.id, accept: false })}>Cancel this payment</Btn>
              ) : null}
            </div>
          ))}
        </Panel>
      )}

      <Panel title="Who pays whom">
        {open.length === 0 && <Empty icon="🎉" title={group.expenses.length ? 'All settled' : 'Nothing to settle yet'} hint={group.expenses.length ? undefined : 'Add the first expense to see who owes what.'} />}
        {open.map(d => {
          // The payer or receiver records it. The owner can for two people who have not joined.
          const label = d.from === me ? 'I paid' : d.to === me ? 'I got it' : owner && !joined(d.from) && !joined(d.to) ? 'Mark paid' : null
          return (
            <div key={`${d.from}-${d.to}`} className="flex items-center gap-2 border-t py-2 first:border-0">
              <div className="min-w-0 flex-1">{flow(d.from, d.to, d.amount)}</div>
              {label && <Btn variant="soft" onClick={() => onPay(d)}>{label}</Btn>}
            </div>
          )
        })}
      </Panel>

      <Panel title="Everyone's balance">
        {group.members.map(m => {
          const v = group.balance.get(m.id) ?? 0
          const width = `${Math.abs(v) / biggest * 50}%`
          return (
            <div key={m.id} className="flex items-center gap-2 py-1.5">
              <Face id={m.id} name={m.display_name} className="size-7 text-[10px]" />
              <span className="w-20 truncate text-sm font-semibold">{name(m.id)}</span>
              {/* Owes grows left of the middle line, is owed grows right */}
              <span aria-hidden="true" className="relative h-2.5 flex-1 rounded-full bg-muted">
                <span className="absolute inset-y-0 left-1/2 w-px bg-muted-foreground/40" />
                {v !== 0 && <span className={cn('absolute inset-y-0 rounded-full', v > 0 ? 'left-1/2 bg-positive' : 'right-1/2 bg-negative')} style={{ width }} />}
              </span>
              <span className={cn('tnum w-24 text-right text-sm font-bold', v > 0 ? 'text-positive' : v < 0 ? 'text-negative' : 'text-muted-foreground')}>{v > 0 ? '+' : ''}{fmt(v)}</span>
            </div>
          )
        })}
      </Panel>

      {done.length > 0 && (
        <Panel title="Payments made">
          {done.map(s => (
            <div key={s.id} className="flex items-center gap-2 border-t py-2 text-sm first:border-0">
              <span className="min-w-0 flex-1">{name(s.from_member)} paid {s.to_member === me ? 'you' : name(s.to_member)}<span className="block text-xs text-muted-foreground">{formatDate(s.created_at)}</span></span>
              <b className="tnum">{fmt(s.amount)}</b>
              {(s.from_member === me || s.to_member === me) && accounts.length > 0 && !group.links.payment.has(s.id) && (
                <Btn variant="soft" onClick={() => onSide(paymentSide(s))}>Choose account</Btn>
              )}
              {(s.to_member === me || owner) && group.everyone.get(s.from_member)?.left_at == null && group.everyone.get(s.to_member)?.left_at == null && (
                <Confirm title="Undo this payment?" message="The amount becomes owed again, for everyone in the group." action="Undo payment" onConfirm={() => answer.mutate({ id: s.id, accept: false })}>
                  {ask => <Btn variant="ghost" onClick={ask}>Undo</Btn>}
                </Confirm>
              )}
            </div>
          ))}
        </Panel>
      )}
    </>
  )
}

function PayForm({ group, debt, name, onDone }: { group: Group; debt: Debt; name: (id: number) => string; onDone: () => void }) {
  const fmt = useFormat()
  const [amount, setAmount] = useState(String(debt.amount / 100))
  const paise = parsePaise(amount)
  const needsConfirm = debt.from === group.me.id && group.everyone.get(debt.to)?.user_id != null
  const mine = debt.from === group.me.id || debt.to === group.me.id
  const fallback = useDefaultAccount()
  const [account, setAccount] = useState<number | null | undefined>(undefined)
  const accountId = !mine ? null : account === undefined ? fallback : account
  const pay = useGroupAction(async () => {
    const id = await call<number>('settle_group', { p_group: group.id, p_from: debt.from, p_to: debt.to, p_amount: paise })
    if (!mine) return
    try {
      await saveLink('payment', id, accountId)
      if (accountId) usePrefs.getState().set({ lastAccountId: accountId })
    } catch {
      toast.add({ type: 'error', title: 'Payment recorded, account not linked', description: 'Choose it under Payments made.' })
    }
  }, onDone)
  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (paise > 0 && !pay.isPending) pay.mutate() }}>
      <p className="text-sm text-muted-foreground">
        {name(debt.from)} → {name(debt.to)}, {fmt(debt.amount)} due. Pay by UPI or cash as usual, then record it here.
        {needsConfirm && ` It counts once ${name(debt.to)} confirms.`}
      </p>
      <Field label="Amount (₹)"><input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} className="field tnum text-2xl! font-bold" /></Field>
      {mine && <AccountPicker label={debt.from === group.me.id ? 'Paid from' : 'Received in'} value={accountId} onChange={setAccount} />}
      <Btn type="submit" className="w-full" disabled={!paise || pay.isPending}>{pay.isPending ? 'Saving…' : 'Record payment'}</Btn>
    </form>
  )
}

function Expenses({ group, name, onEdit, onSide }: { group: Group; name: (id: number) => string; onEdit: (e: Expense) => void; onSide: (s: MySide) => void }) {
  const fmt = useFormat()
  const { accounts } = useMoney()
  if (!group.expenses.length) return <Panel><Empty icon="🧾" title="No expenses yet" hint="Anyone in the group can add one." /></Panel>
  return (
    <div className="space-y-2">
      {group.expenses.map(e => {
        const share = e.shares.find(s => s.member_id === group.me.id)?.amount ?? 0
        const lent = e.paid_by === group.me.id ? e.amount - share : -share
        const involvesLeft = [e.paid_by, ...e.shares.map(s => s.member_id)].some(id => group.everyone.get(id)?.left_at)
        const canEdit = !involvesLeft && (group.me.role === 'owner' || e.created_by === group.me.user_id || e.paid_by === group.me.id)
        const paid = e.paid_by === group.me.id
        const link = group.links.expense.get(e.id)
        // Someone else's entry opens your own side of it: the account you paid from, your category
        const open = () => canEdit ? onEdit(e) : onSide({
          kind: 'expense', id: e.id, accountId: link?.account_id, categoryId: link?.category_id ?? null,
          accountLabel: paid ? 'Paid from' : null,
          split: e.shares.map(s => ({ name: name(s.member_id), amount: fmt(s.amount) })),
          hint: `${name(e.paid_by)} paid ${fmt(e.amount)} for ${e.note} on ${formatDate(e.spent_on)}.`,
        })
        const tappable = canEdit || paid || share > 0
        return (
          <button key={e.id} type="button" disabled={!tappable} onClick={open}
            className="flex w-full items-center gap-2.5 rounded-2xl border bg-card px-3 py-2 text-left hover:border-ring active:scale-[0.99] md:rounded-xl">
            <Face id={e.paid_by} name={group.everyone.get(e.paid_by)?.display_name ?? '?'} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{e.note}</span>
              <span className="block truncate text-xs text-muted-foreground">{name(e.paid_by)} paid {fmt(e.amount)} · {formatDate(e.spent_on)}</span>
              {paid && accounts.length > 0 && !link && <span className="block text-xs font-semibold text-primary">Tap to choose the account</span>}
            </span>
            <span className="text-right">
              <span className={cn('block text-xs', lent > 0 ? 'text-positive' : lent < 0 ? 'text-negative' : 'text-muted-foreground')}>{lent > 0 ? 'you lent' : lent < 0 ? 'your share' : 'not yours'}</span>
              <b className="tnum">{lent === 0 ? '—' : fmt(Math.abs(lent))}</b>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function People({ group }: { group: Group }) {
  const router = useRouter()
  const [adding, setAdding] = useState('')
  const [renaming, setRenaming] = useState<Member | null>(null)
  const owner = group.me.role === 'owner'
  const add = useGroupAction(() => call('add_group_member', { p_group: group.id, p_name: adding.trim() }), () => setAdding(''))
  const unlink = useGroupAction((m: Member) => call('unlink_member', { p_member: m.id }))
  const remove = useGroupAction(async (m: Member) => { await call('remove_member', { p_member: m.id }); return m.id }, id => { if (id === group.me.id) router.push('/groups') })

  return (
    <Panel title={`${group.members.length} ${group.members.length === 1 ? 'member' : 'members'}`}>
      {group.members.map(m => (
        <div key={m.id} className="flex flex-wrap items-center gap-2 border-t py-2 first:border-0">
          <Face id={m.id} name={m.display_name} faded={!m.user_id} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{m.display_name}{m.id === group.me.id && ' (you)'}</span>
            <span className="block text-xs text-muted-foreground">{m.role === 'owner' ? 'Owner' : m.user_id ? 'Joined' : 'Not joined yet'}</span>
          </span>
          {(owner || m.id === group.me.id) && (
            <Btn variant="ghost" aria-label={`Rename ${m.display_name}`} title="Rename" onClick={() => setRenaming(m)}><Pencil /></Btn>
          )}
          {owner && m.id !== group.me.id && <>
            {m.user_id && (
              <Confirm title={`Unlink ${m.display_name}?`} message="Use this if the wrong person took this name. They lose access and the name is free again. Also cancel the invite link so they cannot come back." action="Unlink" onConfirm={() => unlink.mutate(m)}>
                {ask => <Btn variant="ghost" onClick={ask}>Unlink</Btn>}
              </Confirm>
            )}
            <Confirm title={`Remove ${m.display_name}?`} message="Only possible when they owe nothing and are owed nothing. Cancel the invite link too, or they can rejoin with it." action="Remove" onConfirm={() => remove.mutate(m)}>
              {ask => <Btn variant="ghost" className="text-destructive" onClick={ask}>Remove</Btn>}
            </Confirm>
          </>}
        </div>
      ))}
      {owner && (
        <form className="mt-2 flex gap-2" onSubmit={e => { e.preventDefault(); if (adding.trim() && !add.isPending) add.mutate() }}>
          <input maxLength={40} aria-label="Friend's name" value={adding} onChange={e => setAdding(e.target.value)} placeholder="Add a friend by name" className="field" />
          <Btn type="submit" variant="soft" disabled={!adding.trim() || add.isPending}>Add</Btn>
        </form>
      )}
      <Confirm title={`Leave ${group.name}?`} message="You can leave once your balance is zero." action="Leave" onConfirm={() => remove.mutate(group.me)}>
        {ask => <Btn variant="danger" className="mt-2 w-full" onClick={ask}>Leave group</Btn>}
      </Confirm>
      <Modal open={renaming !== null} onClose={() => setRenaming(null)} title="Rename member">
        {renaming && <RenameForm group={group} member={renaming} onDone={() => setRenaming(null)} />}
      </Modal>
    </Panel>
  )
}
