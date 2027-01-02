import type { SupabaseClient } from '@supabase/supabase-js'
import { localISO } from '@/lib/utils'

// How shared groups show up in your own money. Nothing is copied into your personal
// tables: these are worked out on every load, so edits and deletes in a group follow through.

/** One group expense or payment, seen from your side. */
export interface GroupMove {
  type: 'expense' | 'payment'
  id: number
  groupId: number
  group: string
  date: string
  created: string
  note: string
  /** What you paid or received; for a bill someone else paid, your share */
  amount: number
  /** Your own spending in it. Zero for payments. */
  share: number
  /** Change to the linked account's balance */
  delta: number
  accountId: number | null
  categoryId: number | null
  /** The friend who paid, or who is on the other side of a payment. Empty when you paid a bill. */
  other: string
  pending: boolean
}

export interface GroupLink { expense_id: number | null; settlement_id: number | null; account_id: number | null; category_id: number | null }

export interface GroupRows {
  groups: { id: number; name: string }[]
  members: { id: number; group_id: number; user_id: string | null; display_name: string }[]
  expenses: { id: number; group_id: number; paid_by: number; amount: number; note: string; spent_on: string; created_at: string; deleted_at: string | null }[]
  shares: { expense_id: number; member_id: number; amount: number }[]
  settlements: { id: number; group_id: number; from_member: number; to_member: number; amount: number; status: string; created_at: string }[]
  links: GroupLink[]
}

export function buildGroupMoves(rows: GroupRows, userId: string): GroupMove[] {
  const mine = new Set(rows.members.filter(m => m.user_id === userId).map(m => m.id))
  const name = new Map(rows.members.map(m => [m.id, m.display_name]))
  const group = new Map(rows.groups.map(g => [g.id, g.name]))
  const myShare = new Map<number, number>()
  for (const s of rows.shares) if (mine.has(s.member_id)) myShare.set(s.expense_id, s.amount)
  const expenseLink = new Map(rows.links.map(l => [l.expense_id, l]))
  const paymentLink = new Map(rows.links.map(l => [l.settlement_id, l]))

  const expenses = rows.expenses.flatMap((e): GroupMove[] => {
    const paid = mine.has(e.paid_by)
    const share = myShare.get(e.id) ?? 0
    if (e.deleted_at || (!paid && !share)) return []
    const link = expenseLink.get(e.id)
    const accountId = paid ? link?.account_id ?? null : null
    return [{
      type: 'expense', id: e.id, groupId: e.group_id, group: group.get(e.group_id) ?? 'Group', date: e.spent_on, created: e.created_at, note: e.note,
      amount: paid ? e.amount : share, share, delta: paid ? -e.amount : 0, accountId, categoryId: link?.category_id ?? null,
      other: paid ? '' : name.get(e.paid_by) ?? 'Someone', pending: false,
    }]
  })

  const payments = rows.settlements.flatMap((s): GroupMove[] => {
    const sent = mine.has(s.from_member)
    // Money you sent has left your account already. Money coming to you counts once you confirm it.
    if (!sent && !(mine.has(s.to_member) && s.status === 'confirmed')) return []
    return [{
      type: 'payment', id: s.id, groupId: s.group_id, group: group.get(s.group_id) ?? 'Group', date: localISO(new Date(s.created_at)), created: s.created_at, note: '',
      amount: s.amount, share: 0, delta: sent ? -s.amount : s.amount, accountId: paymentLink.get(s.id)?.account_id ?? null, categoryId: null,
      other: name.get(sent ? s.to_member : s.from_member) ?? 'Someone', pending: s.status === 'pending',
    }]
  })

  return [...expenses, ...payments]
}

const PAGE = 1000

export async function fetchGroupMoves(client: unknown, userId: string): Promise<GroupMove[]> {
  const db = client as SupabaseClient
  // A database without groups.sql must not break the rest of the app
  let missing = false
  const read = async <T>(table: string, order: string[]) => {
    const all: T[] = []
    for (let from = 0; ; from += PAGE) {
      let query = db.from(table).select('*')
      for (const column of order) query = query.order(column)
      const { data, error } = await query.range(from, from + PAGE - 1)
      if (error && ['42P01', 'PGRST205'].includes(error.code)) { missing = true; return all }
      if (error) throw new Error(error.message)
      all.push(...(data as T[]))
      if (data.length < PAGE) return all
    }
  }
  const [groups, members, expenses, shares, settlements, links] = await Promise.all([
    read<GroupRows['groups'][number]>('groups', ['id']),
    read<GroupRows['members'][number]>('group_members', ['id']),
    read<GroupRows['expenses'][number]>('group_expenses', ['id']),
    read<GroupRows['shares'][number]>('group_shares', ['expense_id', 'member_id']),
    read<GroupRows['settlements'][number]>('group_settlements', ['id']),
    read<GroupLink>('group_account_links', ['id']),
  ])
  return missing ? [] : buildGroupMoves({ groups, members, expenses, shares, settlements, links }, userId)
}
