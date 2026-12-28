import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  // Only this one other destination is allowed, so the link cannot send people elsewhere
  const recovery = searchParams.get('next') === '/reset-password'
  let signedIn = false
  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    signedIn = !error
  }
  if (recovery) return NextResponse.redirect(`${origin}${signedIn ? '/reset-password' : '/forgot-password?expired=1'}`)
  return NextResponse.redirect(`${origin}/dashboard`)
}
