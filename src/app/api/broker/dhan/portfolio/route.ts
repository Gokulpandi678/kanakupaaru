import { NextResponse } from 'next/server'
import { portfolio } from '@/lib/dhan/api'
import { dhanFailure, fail, readToken, signedInUser } from '@/lib/dhan/session'

export async function GET() {
  const { user } = await signedInUser()
  if (!user) return fail('Please sign in again.', 401)
  const token = await readToken(user.id)
  if (!token) return NextResponse.json({ connected: false })
  try {
    return NextResponse.json({ connected: true, ...(await portfolio(token)) })
  } catch (error) {
    return dhanFailure(error)
  }
}
