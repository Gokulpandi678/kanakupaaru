import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const ACCENTS = [
  { id: 'violet', hue: 285 },
  { id: 'blue', hue: 255 },
  { id: 'teal', hue: 195 },
  { id: 'green', hue: 155 },
  { id: 'rose', hue: 10 },
  { id: 'orange', hue: 50 },
] as const

export const STYLES = [
  { id: 'modern', label: 'Modern', hint: 'Soft, rounded, colourful', swatch: ['#f6f6fa', '#6a45e0', '#ffffff'] },
  { id: 'professional', label: 'Professional', hint: 'Crisp corporate navy', swatch: ['#eef1f5', '#12284b', '#1d5fbf'] },
  { id: 'legacy', label: 'Legacy', hint: 'Classic desktop software', swatch: ['#008080', '#d4d0c8', '#000080'] },
  { id: 'vintage', label: 'Vintage', hint: 'Paper ledger and ink', swatch: ['#f3e9d2', '#7b2d26', '#3b2f23'] },
  { id: 'minimal', label: 'Minimal', hint: 'Black, white, no clutter', swatch: ['#ffffff', '#111111', '#e5e5e5'] },
] as const

export const WIDGETS = {
  insights: 'This month at a glance',
  daily: 'Daily spending',
  trend: 'Last 6 months',
  recent: 'Recent activity',
  spending: 'Where money went',
  budget: 'Monthly budget',
  accounts: 'Accounts',
  people: 'People balances',
} as const
export type WidgetId = keyof typeof WIDGETS

interface Prefs {
  style: string
  accent: string
  hideAmounts: boolean
  monthlyBudget: number // paise, 0 = not set
  widgets: { id: WidgetId; on: boolean }[]
  navOrder: string[] // menu links in the user's order, by href. Empty = the default order
  emojis: Record<number, string> // category id -> emoji
  syncOwner: string | null // account the budget and emojis belong to
  lastAccountId: number | null
  seenAlerts: string[] // alerts already looked at on the Reminders screen
  set: (patch: Partial<Omit<Prefs, 'set'>>) => void
}

/** Per-browser customisation. The budget and emojis also sync to the account (settings-sync.ts). Rehydrated after mount (see AppShell) to keep SSR markup stable. */
export const usePrefs = create<Prefs>()(
  persist(
    set => ({
      style: 'modern',
      accent: 'violet',
      hideAmounts: false,
      monthlyBudget: 0,
      widgets: (Object.keys(WIDGETS) as WidgetId[]).map(id => ({ id, on: true })),
      navOrder: [],
      emojis: {},
      syncOwner: null,
      lastAccountId: null,
      seenAlerts: [],
      set: patch => set(patch),
    }),
    {
      name: 'money-prefs',
      skipHydration: true,
      // v1 redesigned Home: start saved layouts from the new default order
      version: 1,
      migrate: saved => ({ ...(saved as object), widgets: undefined }) as unknown as Prefs,
      // cards added in later versions must appear for people with saved preferences
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<Prefs>
        const known = (s.widgets ?? []).filter(w => w.id in WIDGETS)
        const added = current.widgets.filter(w => !known.some(k => k.id === w.id))
        return { ...current, ...s, widgets: [...known, ...added] }
      },
    },
  ),
)

export type EntryKind = 'expense' | 'income' | 'transfer' | 'lend' | 'gain'
export interface EntryDraft {
  kind?: EntryKind
  amount?: string
  note?: string
  accountId?: number
  toAccountId?: number
  categoryId?: number | null
  personId?: number
  direction?: 'paid' | 'received' // for kind 'lend': I gave / I got
  // Set when changing a saved entry instead of adding one
  edit?: { source: 'transaction' | 'transfer' | 'settlement' | 'adjustment'; id: number }
  date?: string
  splitWith?: number[]
  splitMode?: 'equal' | 'exact'
  typed?: Record<number, string> // custom shares; key 0 is you
}

export const useQuickAdd = create<{
  draft: EntryDraft | null
  open: (draft?: EntryDraft) => void
  close: () => void
}>(set => ({
  draft: null,
  open: (draft = {}) => set({ draft }),
  close: () => set({ draft: null }),
}))

/** Alerts that were new when the Reminders screen was opened, so they stay tagged "New" during that visit. */
export const useFresh = create<{ keys: string[]; add: (keys: string[]) => void; clear: () => void }>(set => ({
  keys: [],
  add: keys => set(s => ({ keys: [...s.keys, ...keys] })),
  clear: () => set({ keys: [] }),
}))
