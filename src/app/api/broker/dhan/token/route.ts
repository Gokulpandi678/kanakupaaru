import { NextResponse } from 'next/server'
import { checkToken } from '@/lib/dhan/api'
import { dhanFailure, fail, saveToken, signedInUser } from '@/lib/dhan/session'

/** Connects with a token generated on web.dhan.co. */
export async function POST(request: Request) {
  const { user } = await signedInUser()
  if (!user) return fail('Please sign in again.', 401)

  const { token } = await request.json().catch(() => ({}))
  // A JWT: this also keeps stray characters out of the cookie and the request header
  if (typeof token !== 'string' || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return fail('That does not look like a Dhan access token.', 400)
  try {
    await checkToken(token)
  } catch (error) {
    return dhanFailure(error)
  }
  await saveToken(user.id, token)
  return NextResponse.json({ ok: true })
}
