'use client'
import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { currentUserId } from '@/lib/money'
import { usePrefs } from '@/lib/prefs'
import { createClient } from '@/lib/supabase/client'

// The monthly budget and category emojis follow the account. The browser copy in
// usePrefs stays as a cache, so screens read it as before.

type Synced = { monthlyBudget?: number; emojis?: Record<number, string> }

/** True while the database has not had the newer supabase/schema.sql run on it. */
const notSetUp = (error: { code?: string }) => ['42703', '42P01', 'PGRST204', 'PGRST205'].includes(error.code ?? '')

async function read(userId: string) {
  const { data, error } = await createClient().from('user_settings').select('monthly_budget, emojis').eq('user_id', userId).maybeSingle()
  if (error && !notSetUp(error)) throw new Error(error.message)
  return { ready: !error, budget: data?.monthly_budget ?? null, emojis: (data?.emojis ?? null) as Record<number, string> | null }
}

/** Returns false if the change could only be kept in this browser. */
async function write(userId: string, { monthlyBudget, emojis }: Synced) {
  const { error } = await createClient().from('user_settings').upsert({
    user_id: userId,
    ...(monthlyBudget !== undefined && { monthly_budget: monthlyBudget }),
    ...(emojis && { emojis }),
    updated_at: new Date().toISOString(),
  })
  if (error && !notSetUp(error)) throw new Error(error.message)
  return !error
}

/** Saves to the account, then to this browser. Emojis are added to the ones already saved. */
export async function saveSettings(patch: Synced) {
  const userId = await currentUserId()
  const emojis = patch.emojis && { ...(await read(userId)).emojis, ...patch.emojis }
  const synced = await write(userId, { ...patch, emojis })
  const local = usePrefs.getState()
  local.set({ ...patch, ...(patch.emojis && { emojis: { ...local.emojis, ...emojis } }) })
  return synced
}

async function pull() {
  const userId = await currentUserId()
  const cloud = await read(userId)
  const local = usePrefs.getState()
  // Values left in this browser by someone else must not reach this account
  const theirs = local.syncOwner !== null && local.syncOwner !== userId
  if (theirs) local.set({ monthlyBudget: 0, emojis: {} })
  if (!cloud.ready) return null

  // First sync from this browser: upload what the account does not have yet
  const { monthlyBudget, emojis, syncOwner } = usePrefs.getState()
  const first = syncOwner === null
  const upload: Synced = {}
  if (first && cloud.budget === null && monthlyBudget > 0) upload.monthlyBudget = monthlyBudget
  if (first && Object.keys(emojis).some(id => !cloud.emojis?.[Number(id)])) upload.emojis = { ...emojis, ...cloud.emojis }
  if (Object.keys(upload).length) await write(userId, upload)

  local.set({
    syncOwner: userId,
    monthlyBudget: upload.monthlyBudget ?? cloud.budget ?? 0,
    emojis: upload.emojis ?? cloud.emojis ?? {},
  })
  return null
}

/** Call once from the signed-in shell, after the saved preferences have been loaded. */
export function useSettingsSync() {
  // Runs again when the window regains focus, so another device's change shows up
  const { refetch } = useQuery({ queryKey: ['settings'], queryFn: pull, enabled: false })
  useEffect(() => {
    void refetch()
    const onFocus = () => void refetch()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refetch])
}
