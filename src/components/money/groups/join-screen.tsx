'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Btn, Loading } from '@/components/money/kit'
import { Logo } from '@/components/money/logo'
import { call, groupError, useGroupAction } from '@/lib/groups'
import { Face } from './bits'

interface Preview { group_id: number; name: string; emoji: string; owner: string | null; count: number; already_member: boolean; free_names: { id: number; name: string }[] }

/** Looks like a ticket: the group on the stub, your name below the tear line. */
export function JoinScreen({ token }: { token: string }) {
  const { data, error, isPending } = useQuery({ queryKey: ['invite', token], queryFn: () => call<Preview>('preview_invite', { p_token: token }), retry: false, gcTime: 0 })

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-4">
      <p className="flex items-center gap-2 font-extrabold text-primary"><Logo size={32} />Kanakupaaru</p>
      <div className="w-full max-w-sm">
        {isPending ? <Loading /> : error ? (
          <div className="space-y-3 rounded-3xl border bg-card p-6 text-center">
            <p className="text-4xl">🔗</p>
            <h1 className="text-xl font-extrabold">Can&apos;t open this invite</h1>
            <p className="text-muted-foreground">{groupError(error.message)}</p>
            <Link href="/dashboard" className="inline-block font-semibold text-primary">Go to home</Link>
          </div>
        ) : <Ticket token={token} invite={data} />}
      </div>
    </main>
  )
}

function Ticket({ token, invite }: { token: string; invite: Preview }) {
  const router = useRouter()
  const [picked, setPicked] = useState<number | 'new' | null>(invite.free_names.length ? null : 'new')
  const [name, setName] = useState('')
  const join = useGroupAction(
    () => call<number>('join_group', { p_token: token, p_member: picked === 'new' ? null : picked, p_name: picked === 'new' ? name.trim() : null }),
    id => router.push(`/groups/${id}`),
  )
  const ready = picked !== null && (picked !== 'new' || name.trim() !== '')
  const row = (on: boolean) => `flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left font-semibold transition ${on ? 'border-primary bg-accent ring-1 ring-primary' : 'hover:border-ring'}`

  return (
    <div className="overflow-hidden rounded-3xl border bg-card shadow-xl">
      <div className="bg-linear-to-br from-(--hero-from) to-(--hero-to) p-6 text-center text-white">
        <p className="text-5xl">{invite.emoji}</p>
        <h1 className="mt-1 text-2xl font-extrabold break-words">{invite.name}</h1>
        <p className="text-sm text-white/80">{invite.owner ? `${invite.owner} invited you` : 'You are invited'} · {invite.count} {invite.count === 1 ? 'person' : 'people'}</p>
      </div>
      <div aria-hidden="true" className="mx-4 border-t-2 border-dashed" />
      <div className="space-y-3 p-5">
        {invite.already_member ? <>
          <p className="text-center font-semibold">You are already in this group.</p>
          <Btn className="w-full" onClick={() => router.push(`/groups/${invite.group_id}`)}>Open group</Btn>
        </> : <>
          {invite.free_names.length > 0 && <p className="text-sm font-semibold text-muted-foreground">Which one is you?</p>}
          {invite.free_names.map(f => (
            <button key={f.id} type="button" aria-pressed={picked === f.id} onClick={() => setPicked(f.id)} className={row(picked === f.id)}>
              <Face id={f.id} name={f.name} />{f.name}
            </button>
          ))}
          {invite.free_names.length > 0 && (
            <button type="button" aria-pressed={picked === 'new'} onClick={() => setPicked('new')} className={row(picked === 'new')}>I am not listed</button>
          )}
          {picked === 'new' && <input autoFocus maxLength={40} aria-label="Your name" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" className="field" />}
          <Btn className="w-full" disabled={!ready || join.isPending} onClick={() => join.mutate()}>{join.isPending ? 'Joining…' : 'Join group'}</Btn>
        </>}
      </div>
    </div>
  )
}
