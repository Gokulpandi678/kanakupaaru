'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Btn, Field } from './kit'
import { Logo } from './logo'

const COPY = {
  login: ['Welcome back', 'Sign in to see your money.', 'Sign in'],
  signup: ['Create your account', 'Start tracking in under a minute.', 'Create account'],
  forgot: ['Reset your password', 'We will email you a link to set a new one.', 'Send reset link'],
  reset: ['Set a new password', 'Use at least 6 characters.', 'Save password'],
} as const

export function AuthScreen({ mode, expired }: { mode: keyof typeof COPY; expired?: boolean }) {
  const router = useRouter()
  const signup = mode === 'signup'
  const forgot = mode === 'forgot'
  const reset = mode === 'reset'
  const [title, subtitle, action] = COPY[mode]
  const [confirm, setConfirm] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (reset && password !== confirm) return setError('The two passwords do not match.')
    setLoading(true)
    setError('')
    const { auth } = createClient()
    if (forgot) {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/auth/callback?next=/reset-password` })
      if (error) { setError(error.message); setLoading(false) }
      else setDone(true)
      return
    }
    if (reset) {
      const { error } = await auth.updateUser({ password })
      if (error) { setError(error.message); setLoading(false) }
      else router.push('/dashboard')
      return
    }
    const { data, error } = signup
      ? await auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback` } })
      : await auth.signInWithPassword({ email, password })
    if (error) { setError(error.message); setLoading(false) }
    else if (data.session) router.push('/dashboard')
    else setDone(true)
  }

  async function google() {
    setError('')
    const { error } = await createClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/auth/callback` } })
    if (error) setError(error.message)
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col justify-center gap-6 bg-linear-to-br from-(--hero-from) to-(--hero-to) p-14 text-white lg:flex">
        <h2 className="text-4xl leading-tight font-extrabold">Know where every rupee goes.</h2>
        <ul className="space-y-3 text-white/85">
          <li>⚡ Add an expense in seconds</li>
          <li>🤝 Split bills and see who owes you</li>
          <li>🎯 Set a budget and know what you can spend today</li>
        </ul>
      </aside>
      <main className="flex items-center justify-center p-5">
        <div className="w-full max-w-sm space-y-5">
          <div>
            <Logo size={48} className="mb-4" />
            <p className="mb-1 text-lg font-extrabold text-primary">Kanakupaaru</p>
            <h1 className="text-3xl font-extrabold">{title}</h1>
            <p className="text-muted-foreground">{subtitle}</p>
          </div>
          {done ? <p className="rounded-xl bg-accent p-4 font-semibold text-accent-foreground">📬 {forgot ? 'If that email has an account, a reset link is on its way. Open it in this browser.' : 'Check your email to confirm your account.'}</p> : (
            <>
              {expired && <p role="alert" className="rounded-xl bg-accent p-4 text-sm font-semibold text-accent-foreground">That reset link did not work. It may have expired, or been opened in a different browser. Send a new one.</p>}
              {(mode === 'login' || signup) && <>
              <Btn variant="soft" className="w-full" onClick={google}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" /><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" /><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" /><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" /></svg>
                Continue with Google
              </Btn>
              <p className="text-center text-xs text-muted-foreground">or use email</p>
              </>}
              <form onSubmit={submit} className="space-y-4">
                {!reset && <Field label="Email"><input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} className="field" /></Field>}
                {!forgot && <div className="relative">
                  <Field label={reset ? 'New password' : 'Password'}><input type={show ? 'text' : 'password'} autoComplete={signup || reset ? 'new-password' : 'current-password'} required minLength={signup || reset ? 6 : undefined} value={password} onChange={e => setPassword(e.target.value)} className="field pr-11!" /></Field>
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 bottom-1.5 p-2 text-muted-foreground">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
                </div>}
                {reset && <Field label="Repeat new password"><input type={show ? 'text' : 'password'} autoComplete="new-password" required value={confirm} onChange={e => setConfirm(e.target.value)} className="field" /></Field>}
                {mode === 'login' && <p className="-mt-2 text-right text-sm"><Link href="/forgot-password" className="font-semibold text-primary hover:underline">Forgot password?</Link></p>}
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Btn type="submit" className="w-full" disabled={loading}>{loading ? 'Please wait…' : action}</Btn>
              </form>
            </>
          )}
          {!reset && <p className="text-center text-sm text-muted-foreground">
            {signup ? 'Have an account? ' : forgot ? 'Remembered it? ' : 'New here? '}
            <Link href={signup || forgot ? '/login' : '/signup'} className="font-semibold text-primary hover:underline">{signup || forgot ? 'Sign in' : 'Create one'}</Link>
          </p>}
        </div>
      </main>
    </div>
  )
}
