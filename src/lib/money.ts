import { fetchGroupMoves, type GroupMove } from '@/lib/group-money'
import type { EntryDraft } from '@/lib/prefs'
import { createClient } from '@/lib/supabase/client'
import type { Account, Adjustment, Allocation, Category, Person, Settlement, Transaction, Transfer } from '@/lib/supabase/types'
import { monthISO } from '@/lib/utils'

export interface MoneyData {
  accounts: Account[]
  categories: Category[]
  people: Person[]
  transactions: Transaction[]
  allocations: Allocation[]
  settlements: Settlement[]
  transfers: Transfer[]
  adjustments: Adjustment[]
  /** Your side of shared group expenses and payments */
  groupMoves: GroupMove[]
}

const TABLES = ['accounts', 'categories', 'people', 'transactions', 'allocations', 'settlements', 'transfers', 'adjustments'] as const
const PAGE = 1000 // PostgREST's default row cap

export async function fetchMoney(): Promise<MoneyData> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Please sign in again.')

  const groupMoves = fetchGroupMoves(supabase, user.id)
  const rows = await Promise.all(TABLES.map(async table => {
    const all: unknown[] = []
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase.from(table).select('*').eq('user_id', user.id).order('id').range(from, from + PAGE - 1)
      // A database that has not re-run schema.sql has no adjustments table: keep the rest of the app working
      if (error && table === 'adjustments' && ['42P01', 'PGRST205'].includes(error.code)) return all
      if (error) throw new Error(error.message)
      all.push(...data)
      if (data.length < PAGE) return all
    }
  }))
  return { ...Object.fromEntries(TABLES.map((t, i) => [t, rows[i]])), groupMoves: await groupMoves } as unknown as MoneyData
}

/** Balances now, or at the end of the day `upto`. */
export function accountBalances(d: MoneyData, upto?: string): Map<number, number> {
  const bal = new Map(d.accounts.map(a => [a.id, a.opening_balance]))
  const add = (id: number | null, v: number) => { if (id !== null && bal.has(id)) bal.set(id, bal.get(id)! + v) }
  const by = <T extends { date: string }>(rows: T[]) => upto ? rows.filter(r => r.date <= upto) : rows
  by(d.transactions).forEach(t => add(t.account_id, t.direction === 'inflow' ? t.total_amount : -t.total_amount))
  by(d.transfers).forEach(t => { add(t.from_account_id, -t.amount); add(t.to_account_id, t.amount) })
  by(d.settlements).filter(s => s.kind === 'cash').forEach(s => add(s.account_id, s.direction === 'received' ? s.amount : -s.amount))
  by(d.adjustments).forEach(a => add(a.account_id, a.amount))
  by(d.groupMoves).forEach(g => add(g.accountId, g.delta))
  return bal
}

/** Money you can spend, and money put into investment accounts. */
export function splitBalances(accounts: Account[], balances: Map<number, number>) {
  let spendable = 0, invested = 0
  accounts.forEach(a => {
    const balance = balances.get(a.id) ?? 0
    if (a.type === 'investment') invested += balance
    else spendable += balance
  })
  return { spendable, invested }
}

/** Gains minus losses recorded between two dates, both included. */
export function investmentReturns(entries: Entry[], from = '', to = '9999') {
  return entries.reduce((sum, e) => e.kind === 'gain' && e.date >= from && e.date <= to ? sum + e.amount : sum, 0)
}

/** Positive: they owe me. Negative: I owe them. */
export function personBalances(d: MoneyData): Map<number, number> {
  const bal = new Map(d.people.map(p => [p.id, 0]))
  const add = (id: number | null, v: number) => { if (id !== null && bal.has(id)) bal.set(id, bal.get(id)! + v) }
  d.allocations.forEach(a => add(a.person_id, a.type === 'receivable' ? a.amount : a.type === 'payable' ? -a.amount : 0))
  d.settlements.forEach(s => add(s.person_id, s.direction === 'received' ? -s.amount : s.amount))
  return bal
}

export interface Entry {
  key: string
  id: number
  /** 'group' entries come from a shared group and are changed there, not here */
  source: 'transaction' | 'transfer' | 'settlement' | 'adjustment' | 'group'
  groupId?: number
  kind: 'expense' | 'income' | 'transfer' | 'settlement' | 'gain'
  date: string
  created: string
  title: string
  subtitle: string
  amount: number // full amount that moved; negative only for an investment loss
  mine: number // my own share of it (differs for split bills)
  accountId: number | null
  toAccountId: number | null
  categoryId: number | null
  note: string
}

/** Every money movement in one newest-first list. */
export function buildEntries(d: MoneyData): Entry[] {
  const account = new Map(d.accounts.map(a => [a.id, a.name]))
  const category = new Map(d.categories.map(c => [c.id, c.name]))
  const person = new Map(d.people.map(p => [p.id, p.name]))
  const allocs = new Map<number, Allocation[]>()
  d.allocations.forEach(a => allocs.set(a.transaction_id, [...(allocs.get(a.transaction_id) ?? []), a]))

  const txns = d.transactions.map((t): Entry => {
    const list = allocs.get(t.id) ?? []
    const own = list.filter(a => a.type === 'myShare')
    const owed = list.filter(a => a.type === 'receivable')
    const categoryId = list.find(a => a.category_id !== null)?.category_id ?? null
    const kind = t.direction === 'inflow' ? 'income' : 'expense'
    const names = owed.map(a => person.get(a.person_id!)).filter(Boolean)
    const title = t.note || category.get(categoryId!) || (kind === 'income' ? 'Income' : 'Expense')
    return {
      key: `t${t.id}`, id: t.id, source: 'transaction', kind, date: t.date, created: t.created_at, title,
      subtitle: [t.note && category.get(categoryId!), account.get(t.account_id!), names.length && `split with ${names.join(', ')}`].filter(Boolean).join(' · '),
      amount: t.total_amount,
      mine: own.length ? own.reduce((s, a) => s + a.amount, 0) : owed.length ? 0 : t.total_amount,
      accountId: t.account_id, toAccountId: null, categoryId, note: t.note,
    }
  })

  const transfers = d.transfers.map((t): Entry => ({
    key: `x${t.id}`, id: t.id, source: 'transfer', kind: 'transfer', date: t.date, created: t.created_at,
    title: t.note || 'Transfer',
    subtitle: `${account.get(t.from_account_id) ?? '?'} → ${account.get(t.to_account_id) ?? '?'}`,
    amount: t.amount, mine: 0, accountId: t.from_account_id, toAccountId: t.to_account_id, categoryId: null, note: t.note,
  }))

  const settlements = d.settlements.map((s): Entry => ({
    key: `s${s.id}`, id: s.id, source: 'settlement', kind: 'settlement', date: s.date, created: s.created_at,
    title: s.direction === 'received' ? `${person.get(s.person_id) ?? 'Someone'} gave you` : `You gave ${person.get(s.person_id) ?? 'someone'}`,
    subtitle: [s.note, account.get(s.account_id!)].filter(Boolean).join(' · '),
    amount: s.amount, mine: 0, accountId: s.account_id, toAccountId: null, categoryId: null, note: s.note,
  }))

  const gains = d.adjustments.map((a): Entry => ({
    key: `g${a.id}`, id: a.id, source: 'adjustment', kind: 'gain', date: a.date, created: a.created_at,
    title: a.note || (a.amount < 0 ? 'Investment loss' : 'Investment gain'),
    subtitle: account.get(a.account_id) ?? '?',
    amount: a.amount, mine: 0, accountId: a.account_id, toAccountId: null, categoryId: null, note: a.note,
  }))

  const groups = d.groupMoves.map((g): Entry => {
    const paid = g.type === 'expense' && !g.other
    const via = g.accountId !== null ? account.get(g.accountId) : paid || g.type === 'payment' ? 'account not chosen' : undefined
    return {
      key: `${g.type === 'expense' ? 'ge' : 'gp'}${g.id}`, id: g.id, source: 'group', groupId: g.groupId,
      kind: g.type === 'expense' ? 'expense' : 'settlement', date: g.date, created: g.created,
      title: g.type === 'expense' ? g.note : g.delta < 0 ? `You paid ${g.other}` : `${g.other} paid you`,
      subtitle: [g.group, g.type === 'expense' && g.other && `${g.other} paid`, category.get(g.categoryId!), via, g.pending && 'awaiting confirmation'].filter(Boolean).join(' · '),
      amount: g.amount, mine: g.share, accountId: g.accountId, toAccountId: null, categoryId: g.categoryId, note: g.note,
    }
  })

  return [...txns, ...transfers, ...settlements, ...gains, ...groups].sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created))
}

export function monthSummary(entries: Entry[], month = monthISO()) {
  const inMonth = entries.filter(e => e.date.startsWith(month))
  const income = inMonth.filter(e => e.kind === 'income').reduce((s, e) => s + e.amount, 0)
  const expenses = inMonth.filter(e => e.kind === 'expense')
  const spent = expenses.reduce((s, e) => s + e.mine, 0)
  const byCategory = new Map<number | null, number>()
  expenses.forEach(e => byCategory.set(e.categoryId, (byCategory.get(e.categoryId) ?? 0) + e.mine))
  return {
    income, spent,
    categories: [...byCategory].filter(([, v]) => v > 0).map(([id, value]) => ({ id, value })).sort((a, b) => b.value - a.value),
  }
}

/**
 * Divides a bill between you (key 0) and others. Amounts typed by hand are kept;
 * everyone left blank shares the remainder equally. Odd paise go to the first
 * blank row, which is you unless you typed your own share.
 */
export function splitShares(total: number, people: number[], typed: Record<number, number | undefined>) {
  const keys = [0, ...people]
  const blank = keys.filter(k => typed[k] === undefined)
  const rest = total - keys.reduce((sum, k) => sum + (typed[k] ?? 0), 0)
  const each = blank.length ? Math.max(Math.floor(rest / blank.length), 0) : 0
  const amounts = new Map(keys.map(k => [k, typed[k] ?? each]))
  if (blank.length && rest > 0) amounts.set(blank[0], rest - each * (blank.length - 1))
  const sum = [...amounts.values()].reduce((a, b) => a + b, 0)
  return { amounts, difference: total - sum }
}

/* ---------- writes ---------- */

export type NewEntry =
  | { kind: 'gain'; date: string; amount: number; note: string; accountId: number } // amount is negative for a loss
  | { kind: 'lend'; date: string; amount: number; note: string; accountId: number; personId: number; direction: 'paid' | 'received' }
  | { kind: 'transfer'; date: string; amount: number; note: string; accountId: number; toAccountId: number }
  | { kind: 'expense' | 'income'; date: string; amount: number; note: string; accountId: number; categoryId: number | null; splitMode: 'equal' | 'exact'; shares: { personId: number; amount: number }[] }

export async function currentUserId() {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user) throw new Error('Please sign in again.')
  return user.id
}

export function check(error: { message: string } | null) {
  if (error) throw new Error(error.message)
}

function allocationRows(e: Extract<NewEntry, { kind: 'expense' | 'income' }>, user_id: string, transaction_id: number) {
  const shares = e.kind === 'expense' ? e.shares : []
  if (!shares.length && !e.categoryId) return []
  const mine = e.amount - shares.reduce((sum, s) => sum + s.amount, 0)
  const base = { user_id, transaction_id, category_id: e.categoryId }
  return [
    { ...base, type: 'myShare', person_id: null, amount: mine },
    ...shares.map(s => ({ ...base, type: 'receivable', person_id: s.personId, amount: s.amount })),
  ]
}

/** The saved entry as form values. Null when the form cannot hold it without losing data. */
export function editDraft(d: MoneyData, e: Entry): EntryDraft | null {
  if (e.source === 'group') return null
  const draft: EntryDraft = {
    edit: { source: e.source, id: e.id }, date: e.date, amount: String(e.amount / 100), note: e.note,
    accountId: e.accountId ?? undefined,
  }
  if (e.source === 'adjustment') {
    // The form asks for the balance, so show what it was once this gain or loss was counted
    const others = { ...d, adjustments: d.adjustments.filter(a => a.id !== e.id) }
    const balance = (accountBalances(others, e.date).get(e.accountId!) ?? 0) + e.amount
    return balance < 0 ? null : { ...draft, kind: 'gain', amount: String(balance / 100) }
  }
  if (e.source === 'transfer') return { ...draft, kind: 'transfer', toAccountId: e.toAccountId ?? undefined }
  if (e.source === 'settlement') {
    const s = d.settlements.find(s => s.id === e.id)
    return s ? { ...draft, kind: 'lend', personId: s.person_id, direction: s.direction as 'paid' | 'received' } : null
  }
  const txn = d.transactions.find(t => t.id === e.id)
  const list = d.allocations.filter(a => a.transaction_id === e.id)
  if (!txn || list.some(a => a.type === 'payable')) return null
  const owed = list.filter(a => a.type === 'receivable')
  return {
    ...draft, kind: e.kind as 'expense' | 'income', categoryId: e.categoryId,
    splitWith: owed.map(a => a.person_id!),
    splitMode: txn.split_mode === 'equal' ? 'equal' : 'exact',
    typed: txn.split_mode === 'equal' || !owed.length ? {} : Object.fromEntries([[0, String(e.mine / 100)], ...owed.map(a => [a.person_id!, String(a.amount / 100)])]),
  }
}

export async function updateEntry(id: number, e: NewEntry): Promise<void> {
  const supabase = createClient()
  const user_id = await currentUserId()
  const common = { date: e.date, note: e.note }

  if (e.kind === 'gain') {
    check((await supabase.from('adjustments').update({ ...common, account_id: e.accountId, amount: e.amount }).eq('id', id)).error)
    return
  }

  if (e.kind === 'lend') {
    check((await supabase.from('settlements').update({ ...common, person_id: e.personId, account_id: e.accountId, amount: e.amount, direction: e.direction }).eq('id', id)).error)
    return
  }
  if (e.kind === 'transfer') {
    check((await supabase.from('transfers').update({ ...common, from_account_id: e.accountId, to_account_id: e.toAccountId, amount: e.amount }).eq('id', id)).error)
    return
  }

  // Add the new shares before removing the old ones, so a failure never leaves the bill without any
  const old = await supabase.from('allocations').select('id').eq('transaction_id', id)
  check(old.error)
  const rows = allocationRows(e, user_id, id)
  let added: number[] = []
  if (rows.length) {
    const res = await supabase.from('allocations').insert(rows).select('id')
    check(res.error)
    added = res.data!.map(a => a.id)
  }
  const split = e.kind === 'expense' && e.shares.length > 0
  const { error } = await supabase.from('transactions')
    .update({ ...common, account_id: e.accountId, total_amount: e.amount, direction: e.kind === 'income' ? 'inflow' : 'outflow', split_mode: split ? e.splitMode : 'none' })
    .eq('id', id)
  if (error) {
    await supabase.from('allocations').delete().in('id', added)
    throw new Error(error.message)
  }
  check((await supabase.from('allocations').delete().in('id', old.data!.map(a => a.id))).error)
}

/** Saves and returns a function that undoes it. */
export async function createEntry(e: NewEntry): Promise<() => Promise<void>> {
  const supabase = createClient()
  const user_id = await currentUserId()

  if (e.kind === 'gain') {
    const { data, error } = await supabase.from('adjustments')
      .insert({ user_id, date: e.date, account_id: e.accountId, amount: e.amount, note: e.note })
      .select().single()
    check(error)
    return () => deleteEntry('adjustment', data!.id)
  }

  // Lending and borrowing are not spending or income, only a change in who owes whom
  if (e.kind === 'lend') {
    const { data, error } = await supabase.from('settlements')
      .insert({ user_id, date: e.date, person_id: e.personId, account_id: e.accountId, amount: e.amount, direction: e.direction, kind: 'cash', note: e.note })
      .select().single()
    check(error)
    return () => deleteEntry('settlement', data!.id)
  }

  if (e.kind === 'transfer') {
    const { data, error } = await supabase.from('transfers')
      .insert({ user_id, date: e.date, from_account_id: e.accountId, to_account_id: e.toAccountId, amount: e.amount, note: e.note })
      .select().single()
    check(error)
    return () => deleteEntry('transfer', data!.id)
  }

  const shares = e.kind === 'expense' ? e.shares : []
  const split = shares.length > 0
  const { data: txn, error } = await supabase.from('transactions')
    .insert({ user_id, date: e.date, account_id: e.accountId, total_amount: e.amount, direction: e.kind === 'income' ? 'inflow' : 'outflow', note: e.note, split_mode: split ? e.splitMode : 'none' })
    .select().single()
  check(error)

  const rows = allocationRows(e, user_id, txn!.id)
  if (rows.length) {
    const { error: allocError } = await supabase.from('allocations').insert(rows)
    if (allocError) {
      await deleteEntry('transaction', txn!.id) // don't leave a half-saved bill
      throw new Error(allocError.message)
    }
  }
  return () => deleteEntry('transaction', txn!.id)
}

export async function deleteEntry(source: Entry['source'], id: number) {
  if (source === 'group') throw new Error('Change this inside its group.')
  const supabase = createClient()
  if (source === 'transaction') {
    check((await supabase.from('allocations').delete().eq('transaction_id', id)).error)
    check((await supabase.from('transactions').delete().eq('id', id)).error)
  } else {
    check((await supabase.from(({ transfer: 'transfers', settlement: 'settlements', adjustment: 'adjustments' } as const)[source]).delete().eq('id', id)).error)
  }
}
