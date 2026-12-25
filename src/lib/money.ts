import { createClient } from '@/lib/supabase/client'
import type { Account, Allocation, Category, Person, Settlement, Transaction, Transfer } from '@/lib/supabase/types'
import { monthISO } from '@/lib/utils'

export interface MoneyData {
  accounts: Account[]
  categories: Category[]
  people: Person[]
  transactions: Transaction[]
  allocations: Allocation[]
  settlements: Settlement[]
  transfers: Transfer[]
}

const TABLES = ['accounts', 'categories', 'people', 'transactions', 'allocations', 'settlements', 'transfers'] as const
const PAGE = 1000 // PostgREST's default row cap

export async function fetchMoney(): Promise<MoneyData> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Please sign in again.')

  const rows = await Promise.all(TABLES.map(async table => {
    const all: unknown[] = []
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase.from(table).select('*').eq('user_id', user.id).order('id').range(from, from + PAGE - 1)
      if (error) throw new Error(error.message)
      all.push(...data)
      if (data.length < PAGE) return all
    }
  }))
  return Object.fromEntries(TABLES.map((t, i) => [t, rows[i]])) as unknown as MoneyData
}

export function accountBalances(d: MoneyData): Map<number, number> {
  const bal = new Map(d.accounts.map(a => [a.id, a.opening_balance]))
  const add = (id: number | null, v: number) => { if (id !== null && bal.has(id)) bal.set(id, bal.get(id)! + v) }
  d.transactions.forEach(t => add(t.account_id, t.direction === 'inflow' ? t.total_amount : -t.total_amount))
  d.transfers.forEach(t => { add(t.from_account_id, -t.amount); add(t.to_account_id, t.amount) })
  d.settlements.filter(s => s.kind === 'cash').forEach(s => add(s.account_id, s.direction === 'received' ? s.amount : -s.amount))
  return bal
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
  source: 'transaction' | 'transfer' | 'settlement'
  kind: 'expense' | 'income' | 'transfer' | 'settlement'
  date: string
  created: string
  title: string
  subtitle: string
  amount: number // full amount that moved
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

  return [...txns, ...transfers, ...settlements].sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created))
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

/** Saves and returns a function that undoes it. */
export async function createEntry(e: NewEntry): Promise<() => Promise<void>> {
  const supabase = createClient()
  const user_id = await currentUserId()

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

  if (split || e.categoryId) {
    const mine = e.amount - shares.reduce((sum, s) => sum + s.amount, 0)
    const base = { user_id, transaction_id: txn!.id, category_id: e.categoryId }
    const { error: allocError } = await supabase.from('allocations').insert([
      { ...base, type: 'myShare', person_id: null, amount: mine },
      ...shares.map(s => ({ ...base, type: 'receivable', person_id: s.personId, amount: s.amount })),
    ])
    if (allocError) {
      await deleteEntry('transaction', txn!.id) // don't leave a half-saved bill
      throw new Error(allocError.message)
    }
  }
  return () => deleteEntry('transaction', txn!.id)
}

export async function deleteEntry(source: Entry['source'], id: number) {
  const supabase = createClient()
  if (source === 'transaction') {
    check((await supabase.from('allocations').delete().eq('transaction_id', id)).error)
    check((await supabase.from('transactions').delete().eq('id', id)).error)
  } else {
    check((await supabase.from(source === 'transfer' ? 'transfers' : 'settlements').delete().eq('id', id)).error)
  }
}
