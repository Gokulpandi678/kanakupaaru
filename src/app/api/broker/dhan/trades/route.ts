import { NextResponse } from 'next/server'
import { trades } from '@/lib/dhan/api'
import { dhanFailure, fail, readToken, signedInUser } from '@/lib/dhan/session'
import { periods } from '@/lib/investments'

/** Copies past trades from Dhan into the database. Running it again adds nothing twice. */
export async function POST(request: Request) {
  const { supabase, user } = await signedInUser()
  if (!user) return fail('Please sign in again.', 401)
  const token = await readToken(user.id)
  if (!token) return fail('Connect Dhan first.', 401)

  const { from, to } = await request.json().catch(() => ({}))
  const chunks = periods(String(from), String(to))
  if (!chunks.length) return fail('Pick a start date in the last 10 years.', 400)

  let found = 0
  try {
    // Saved period by period, so a failure part way keeps what was already read
    for (const [start, end] of chunks) {
      const rows = (await trades(token, start, end)).map(t => ({ ...t, user_id: user.id, broker: 'dhan' }))
      for (let i = 0; i < rows.length; i += 500) {
        const { error } = await supabase.from('broker_trades').upsert(rows.slice(i, i + 500), { onConflict: 'user_id,broker,trade_key' })
        if (error) {
          const missing = ['42P01', 'PGRST205'].includes(error.code)
          return fail(missing ? 'Run supabase/schema.sql in Supabase first, then sync again.' : error.message, 500)
        }
      }
      found += rows.length
    }
  } catch (error) {
    return dhanFailure(error)
  }
  return NextResponse.json({ found })
}
