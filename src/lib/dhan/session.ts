// Server only. The Dhan token lives in an HTTP-only cookie, so page scripts never see it.
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { DhanError } from './api'

const COOKIE = 'dhan_session'
const DAY = 24 * 60 * 60

export async function signedInUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return { supabase, user }
}

/** The token, but only for the account that connected it. */
export async function readToken(userId: string) {
  const [owner, token] = (await cookies()).get(COOKIE)?.value.split(' ') ?? []
  return owner === userId ? token : undefined
}

export async function saveToken(userId: string, token: string, expiryTime?: string) {
  // Dhan sends Indian time without a zone
  const seconds = expiryTime ? Math.floor((Date.parse(`${expiryTime}+05:30`) - Date.now()) / 1000) : DAY
  ;(await cookies()).set(COOKIE, `${userId} ${token}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/broker/dhan',
    maxAge: seconds > 60 ? Math.min(seconds, DAY) : DAY,
  })
}

export async function clearToken() {
  ;(await cookies()).set(COOKIE, '', { path: '/api/broker/dhan', maxAge: 0 })
}

export const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status })

/** Turns a failed Dhan call into a reply, dropping a token that no longer works. */
export async function dhanFailure(error: unknown) {
  if (error instanceof DhanError && error.expired) {
    await clearToken()
    return fail('Your Dhan session has ended. Connect again.', 401)
  }
  if (error instanceof DhanError && error.code === 'DH-902') return fail('Dhan says this account has no access to that API.', 403)
  return fail(error instanceof Error ? error.message : 'Could not reach Dhan.', 502)
}
