import { NextResponse, type NextRequest } from 'next/server'
import { exchange } from '@/lib/dhan/api'
import { saveToken, signedInUser } from '@/lib/dhan/session'

// Dhan sends the browser back here with a one-time tokenId
export async function GET(request: NextRequest) {
  const { user } = await signedInUser()
  if (!user) return NextResponse.redirect(new URL('/login', request.url))

  const url = new URL('/investments', request.url)
  const tokenId = request.nextUrl.searchParams.get('tokenId')
  try {
    if (!tokenId) throw new Error('Dhan did not send a login token. Try again.')
    const { accessToken, expiryTime } = await exchange(tokenId)
    await saveToken(user.id, accessToken, expiryTime)
  } catch (error) {
    url.searchParams.set('error', error instanceof Error ? error.message : 'Could not reach Dhan.')
  }
  return NextResponse.redirect(url)
}
