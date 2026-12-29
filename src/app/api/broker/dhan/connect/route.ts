import { NextResponse, type NextRequest } from 'next/server'
import { loginUrl } from '@/lib/dhan/api'
import { signedInUser } from '@/lib/dhan/session'

export async function GET(request: NextRequest) {
  const { user } = await signedInUser()
  if (!user) return NextResponse.redirect(new URL('/login', request.url))
  try {
    return NextResponse.redirect(await loginUrl())
  } catch (error) {
    const url = new URL('/investments', request.url)
    url.searchParams.set('error', error instanceof Error ? error.message : 'Could not reach Dhan.')
    return NextResponse.redirect(url)
  }
}
