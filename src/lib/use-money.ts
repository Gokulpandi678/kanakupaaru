'use client'
import { useCallback, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { accountBalances, buildEntries, fetchMoney, personBalances, type MoneyData } from '@/lib/money'
import { usePrefs } from '@/lib/prefs'
import { formatPaise } from '@/lib/utils'
import { toast } from '@/components/ui/toast'

const EMPTY: MoneyData = { accounts: [], categories: [], people: [], transactions: [], allocations: [], settlements: [], transfers: [], adjustments: [], groupMoves: [] }

/** One cached snapshot shared by every screen, so switching pages is instant. */
export function useMoney() {
  const query = useQuery({ queryKey: ['money'], queryFn: fetchMoney })
  const data = query.data ?? EMPTY
  const derived = useMemo(() => ({
    entries: buildEntries(data),
    accountBalance: accountBalances(data),
    personBalance: personBalances(data),
    accounts: data.accounts.filter(a => !a.archived).sort((a, b) => a.id - b.id),
    categories: data.categories.filter(c => !c.archived).sort((a, b) => a.name.localeCompare(b.name)),
    people: data.people.filter(p => !p.archived).sort((a, b) => a.name.localeCompare(b.name)),
  }), [data])
  return { ...derived, data, loading: query.isPending, error: query.error }
}

export function errorToast(e: unknown) {
  toast.add({ type: 'error', title: 'Something went wrong', description: e instanceof Error ? e.message : String(e) })
}

/** Mutation that refreshes the snapshot and reports failures. */
export function useWrite<T, R = void>(fn: (input: T) => Promise<R>, onDone?: (result: R, input: T) => void) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async (result, input) => {
      await qc.invalidateQueries({ queryKey: ['money'] })
      onDone?.(result, input)
    },
    onError: errorToast,
  })
}

/** Formats paise, respecting the "hide amounts" privacy switch. */
export function useFormat() {
  const hide = usePrefs(s => s.hideAmounts)
  return useCallback((paise: number) => {
    if (hide) return '₹ ••••'
    return (paise < 0 ? '−' : '') + formatPaise(paise)
  }, [hide])
}
