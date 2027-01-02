'use client'
import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { toast } from '@/components/ui/toast'
import type { GroupLink } from '@/lib/group-money'

// Shared groups. Kept apart from the personal money data so the feature can be removed cleanly:
// see supabase/groups.sql and supabase/groups-revert.sql.

export interface Member { id: number; group_id: number; user_id: string | null; display_name: string; role: 'owner' | 'member'; left_at: string | null }
export interface Share { expense_id: number; member_id: number; amount: number }
export interface Expense { id: number; group_id: number; paid_by: number; amount: number; note: string; spent_on: string; split_mode: 'equal' | 'exact'; created_by: string | null; deleted_at: string | null; shares: Share[] }
export interface GroupSettlement { id: number; group_id: number; from_member: number; to_member: number; amount: number; status: 'pending' | 'confirmed'; created_at: string }
export interface Invite { group_id: number; token: string; expires_at: string; revoked_at: string | null }
export interface Debt { from: number; to: number; amount: number }

export interface Group {
  id: number
  name: string
  emoji: string
  me: Member
  /** Everyone who is still in the group */
  members: Member[]
  /** Includes people who left, so old entries still show a name */
  everyone: Map<number, Member>
  expenses: Expense[]
  settlements: GroupSettlement[]
  /** Above zero: others owe this member */
  balance: Map<number, number>
  debts: Debt[]
  invite: Invite | null
  /** Your private account and category choices, by expense id and by payment id */
  links: { expense: Map<number, GroupLink>; payment: Map<number, GroupLink> }
}

// The generated Database type covers the personal tables only
export const groupsDb = () => createClient() as unknown as SupabaseClient

const PAGE = 1000

async function readAll<T>(db: SupabaseClient, table: string, order: string[]): Promise<T[]> {
  const all: T[] = []
  for (let from = 0; ; from += PAGE) {
    let query = db.from(table).select('*')
    for (const column of order) query = query.order(column)
    const { data, error } = await query.range(from, from + PAGE - 1)
    if (error) throw Object.assign(new Error(error.message), { code: error.code })
    all.push(...(data as T[]))
    if (data.length < PAGE) return all
  }
}

async function fetchGroups() {
  const db = groupsDb()
  const { data: { user } } = await db.auth.getUser()
  if (!user) throw new Error('Please sign in again.')
  const [groups, members, expenses, shares, settlements, invites, links] = await Promise.all([
    readAll<{ id: number; name: string; emoji: string }>(db, 'groups', ['id']),
    readAll<Member>(db, 'group_members', ['id']),
    readAll<Omit<Expense, 'shares'>>(db, 'group_expenses', ['id']),
    readAll<Share>(db, 'group_shares', ['expense_id', 'member_id']),
    readAll<GroupSettlement>(db, 'group_settlements', ['id']),
    readAll<Invite>(db, 'group_invites', ['id']),
    readAll<GroupLink>(db, 'group_account_links', ['id']),
  ])
  return { userId: user.id, groups, members, expenses, shares, settlements, invites, links }
}

type Raw = Awaited<ReturnType<typeof fetchGroups>>

function build(raw: Raw): Group[] {
  const shares = new Map<number, Share[]>()
  for (const s of raw.shares) shares.set(s.expense_id, [...(shares.get(s.expense_id) ?? []), s])
  const now = Date.now()
  const links = {
    expense: new Map(raw.links.flatMap(l => l.expense_id ? [[l.expense_id, l] as const] : [])),
    payment: new Map(raw.links.flatMap(l => l.settlement_id ? [[l.settlement_id, l] as const] : [])),
  }
  return raw.groups.flatMap(g => {
    const all = raw.members.filter(m => m.group_id === g.id)
    const members = all.filter(m => !m.left_at)
    const me = members.find(m => m.user_id === raw.userId)
    if (!me) return []
    const expenses = raw.expenses.filter(e => e.group_id === g.id && !e.deleted_at)
      .map(e => ({ ...e, shares: shares.get(e.id) ?? [] }))
      .sort((a, b) => b.spent_on.localeCompare(a.spent_on) || b.id - a.id)
    const settlements = raw.settlements.filter(s => s.group_id === g.id).sort((a, b) => b.id - a.id)
    const balance = balances(all, expenses, settlements)
    const invite = raw.invites.find(i => i.group_id === g.id && !i.revoked_at && Date.parse(i.expires_at) > now) ?? null
    return [{ id: g.id, name: g.name, emoji: g.emoji, me, members, everyone: new Map(all.map(m => [m.id, m])), expenses, settlements, balance, debts: simplify(balance), invite, links }]
  })
}

export function balances(members: { id: number }[], expenses: Expense[], settlements: GroupSettlement[]) {
  const net = new Map(members.map(m => [m.id, 0]))
  const add = (id: number, v: number) => net.set(id, (net.get(id) ?? 0) + v)
  for (const e of expenses) {
    add(e.paid_by, e.amount)
    for (const s of e.shares) add(s.member_id, -s.amount)
  }
  for (const s of settlements) {
    if (s.status !== 'confirmed') continue
    add(s.from_member, s.amount)
    add(s.to_member, -s.amount)
  }
  return net
}

/** A short list of payments that brings everyone to zero: largest debtor pays largest creditor, repeat. */
export function simplify(balance: Map<number, number>): Debt[] {
  const left = [...balance].map(([id, v]) => ({ id, v }))
  const out: Debt[] = []
  while (left.length) {
    left.sort((a, b) => a.v - b.v || a.id - b.id)
    const debtor = left[0], creditor = left[left.length - 1]
    const amount = Math.min(-debtor.v, creditor.v)
    if (amount <= 0) break
    out.push({ from: debtor.id, to: creditor.id, amount })
    debtor.v += amount
    creditor.v -= amount
  }
  return out
}

/** Splits to the paisa. The first people take the leftover, so shares always add up. */
export function equalShares(total: number, ids: number[]) {
  const base = Math.floor(total / ids.length)
  const extra = total - base * ids.length
  return ids.map((member, i) => ({ member, amount: base + (i < extra ? 1 : 0) }))
}

/** What this member's own part of all group expenses comes to, in one month or ever. */
export function myShare(group: Group, month?: string) {
  return group.expenses.filter(e => !month || e.spent_on.startsWith(month))
    .reduce((sum, e) => sum + (e.shares.find(s => s.member_id === group.me.id)?.amount ?? 0), 0)
}

export function useGroups() {
  const query = useQuery({
    queryKey: ['groups'],
    queryFn: fetchGroups,
    refetchInterval: 15_000, // friends' changes appear without a reload
    retry: 1,
  })
  const groups = useMemo(() => query.data ? build(query.data) : [], [query.data])
  const code = (query.error as { code?: string } | null)?.code
  return {
    groups,
    loading: query.isPending,
    error: query.data ? null : query.error,
    /** groups.sql has not been run on this database */
    notSetUp: code === '42P01' || code === 'PGRST205',
  }
}

const MESSAGES: Record<string, string> = {
  invite_invalid: 'This link no longer works. Ask for a new one.',
  name_taken: 'Someone else just took that name.',
  group_full: 'A group can have 50 people at most.',
  not_allowed: 'You cannot do that in this group.',
  not_settled: 'Settle their balance first, then remove them.',
  bad_split: 'The shares do not add up to the total.',
  member_left: 'Someone in this entry has left the group, so it can no longer change.',
  already_pending: 'A payment is already waiting for confirmation.',
}

export const groupError = (message: string) => MESSAGES[message] ?? message

/** Calls a database function from groups.sql. */
export async function call<T = void>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await groupsDb().rpc(fn, args)
  if (error) throw new Error(error.message)
  return data as T
}

/** Remembers which of your accounts a group entry went through. Private to you. */
export async function saveLink(kind: 'expense' | 'payment', id: number, accountId: number | null, categoryId: number | null = null) {
  const column = kind === 'expense' ? 'expense_id' : 'settlement_id'
  const { error } = await groupsDb().from('group_account_links')
    .upsert({ [column]: id, account_id: accountId, category_id: categoryId }, { onConflict: `user_id,${column}` })
  if (error) throw new Error(error.message)
}

export function useGroupAction<T = void, R = void>(fn: (input: T) => Promise<R>, onDone?: (result: R) => void) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async result => {
      // Balances on Home, Accounts and Activity include group money
      await Promise.all([qc.invalidateQueries({ queryKey: ['groups'] }), qc.invalidateQueries({ queryKey: ['money'] })])
      onDone?.(result)
    },
    onError: async (e: Error) => {
      toast.add({ type: 'error', title: 'That did not work', description: groupError(e.message) })
      await qc.invalidateQueries({ queryKey: ['groups'] })
    },
  })
}
