import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// A group invite link. Remembered in a cookie so it survives signing up or signing in.
const INVITE = /^\/join\/[a-f0-9]{64}$/

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const isAuth = request.nextUrl.pathname.startsWith('/login') ||
    request.nextUrl.pathname.startsWith('/signup') ||
    request.nextUrl.pathname === '/forgot-password'

  // The OAuth callback has no session yet: it must run to create one
  const isCallback = request.nextUrl.pathname === '/auth/callback'

  // The landing page is for visitors who are not signed in
  const isLanding = request.nextUrl.pathname === '/'

  const path = request.nextUrl.pathname
  if (!user && INVITE.test(path)) {
    const redirect = NextResponse.redirect(new URL('/signup', request.url))
    redirect.cookies.set('invite', path, { httpOnly: true, sameSite: 'lax', secure: request.nextUrl.protocol === 'https:', maxAge: 86400 })
    return redirect
  }

  // Just signed in with an invite waiting: go back to it
  const invite = request.cookies.get('invite')?.value
  if (user && invite && INVITE.test(invite) && (path === '/dashboard' || isAuth || isLanding)) {
    const redirect = NextResponse.redirect(new URL(invite, request.url))
    supabaseResponse.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie))
    redirect.cookies.delete('invite')
    return redirect
  }

  if (!user && !isAuth && !isCallback && !isLanding) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (user && (isAuth || isLanding)) {
    const redirect = NextResponse.redirect(new URL('/dashboard', request.url))
    // Keep a session that was just refreshed, or the next request arrives signed out
    supabaseResponse.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie))
    return redirect
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icon|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
