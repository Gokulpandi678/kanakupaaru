import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { exchange } from '@/lib/dhan/api'
import { saveToken, signedInUser } from '@/lib/dhan/session'

// Dhan sends the browser back here with a one-time tokenId
export async function GET(request: NextRequest) {
  const { user } = await signedInUser()
  // Redirects use paths only, so they stay on the site's own address behind a proxy
  if (!user) redirect('/login')

  let target = '/investments'
  const tokenId = request.nextUrl.searchParams.get('tokenId')
  try {
    if (!tokenId) throw new Error('Dhan did not send a login token. Try again.')
    const { accessToken, expiryTime } = await exchange(tokenId)
    await saveToken(user.id, accessToken, expiryTime)
  } catch (error) {
    target += `?error=${encodeURIComponent(error instanceof Error ? error.message : 'Could not reach Dhan.')}`
  }
  redirect(target)
}
