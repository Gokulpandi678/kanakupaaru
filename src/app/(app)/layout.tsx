import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { AppShell } from '@/components/money/app-shell'
import { Loading } from '@/components/money/kit'

// Reads cookies, so it sits in its own boundary and the shell can still prerender.
// connection() keeps it out of prerendering: Supabase calls Date.now() to check session expiry.
async function AuthGate() {
  await connection()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return null
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense>
        <AuthGate />
      </Suspense>
      <Suspense fallback={<Loading />}>
        <AppShell>
          <Suspense fallback={<Loading />}>{children}</Suspense>
        </AppShell>
      </Suspense>
    </>
  )
}
