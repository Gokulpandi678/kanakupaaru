import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  // Only this one other destination is allowed, so the link cannot send people elsewhere
  const recovery = searchParams.get('next') === '/reset-password'
  let signedIn = false
  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    signedIn = !error
  }
  // Paths only: behind a proxy such as Nginx, request.url holds the server's own address, not the site's
  if (recovery) redirect(signedIn ? '/reset-password' : '/forgot-password?expired=1')
  redirect('/dashboard')
}
