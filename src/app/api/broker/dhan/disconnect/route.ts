import { NextResponse } from 'next/server'
import { clearToken, fail, signedInUser } from '@/lib/dhan/session'

export async function POST() {
  const { user } = await signedInUser()
  if (!user) return fail('Please sign in again.', 401)
  await clearToken()
  return NextResponse.json({ ok: true })
}
