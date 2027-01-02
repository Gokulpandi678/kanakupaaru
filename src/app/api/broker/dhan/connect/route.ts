import { redirect } from 'next/navigation'
import { NextResponse } from 'next/server'
import { loginUrl } from '@/lib/dhan/api'
import { signedInUser } from '@/lib/dhan/session'

export async function GET() {
  const { user } = await signedInUser()
  // Redirects within the site use paths only, so they stay on its own address behind a proxy
  if (!user) redirect('/login')
  try {
    return NextResponse.redirect(await loginUrl())
  } catch (error) {
    redirect(`/investments?error=${encodeURIComponent(error instanceof Error ? error.message : 'Could not reach Dhan.')}`)
  }
}
