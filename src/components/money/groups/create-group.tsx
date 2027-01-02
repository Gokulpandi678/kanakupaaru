'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, X } from 'lucide-react'
import { Btn, Chip, Field, Modal } from '@/components/money/kit'
import { call, groupsDb, useGroupAction } from '@/lib/groups'
import { Face } from './bits'

export const EMOJIS = ['🏖️', '🏠', '🍽️', '🚗', '✈️', '🎉', '👥']

export function CreateGroup({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="New group">
      <CreateForm />
    </Modal>
  )
}

function CreateForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState(EMOJIS[0])
  const [myName, setMyName] = useState('')
  const [friends, setFriends] = useState<string[]>([])
  const [friend, setFriend] = useState('')

  useEffect(() => {
    void groupsDb().auth.getUser().then(({ data }) => {
      const full = data.user?.user_metadata?.full_name as string | undefined
      if (full) setMyName(current => current || full.split(' ')[0])
    })
  }, [])

  // A name still in the box counts, so nobody is lost by pressing Create too soon
  const all = [...friends, friend.trim()].filter(Boolean)
  const addFriend = () => {
    if (friend.trim()) setFriends(all)
    setFriend('')
  }
  const create = useGroupAction(
    () => call<number>('create_group', { p_name: name.trim(), p_emoji: emoji, p_my_name: myName.trim(), p_friends: all }),
    id => router.push(`/groups/${id}`),
  )
  const ready = name.trim() && myName.trim()

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (ready && !create.isPending) create.mutate() }}>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Group icon">
        {EMOJIS.map(e => <Chip key={e} active={e === emoji} className="text-lg" onClick={() => setEmoji(e)}>{e}</Chip>)}
      </div>
      <Field label="Group name"><input autoFocus maxLength={40} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Goa trip" className="field" /></Field>
      <Field label="Your name in this group"><input maxLength={40} value={myName} onChange={e => setMyName(e.target.value)} placeholder="What friends call you" className="field" /></Field>
      <div className="space-y-2">
        <Field label="Friends (you can add more later)">
          <span className="flex gap-2">
            <input maxLength={40} value={friend} onChange={e => setFriend(e.target.value)} placeholder="Friend's name"
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addFriend() } }} className="field" />
            <Btn variant="soft" className="shrink-0" onClick={addFriend} aria-label="Add friend"><Plus /></Btn>
          </span>
        </Field>
        {friends.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {friends.map((f, i) => (
              <Chip key={i} onClick={() => setFriends(friends.filter((_, x) => x !== i))} aria-label={`Remove ${f}`}>
                <Face id={i + 1} name={f} className="-ml-1.5 size-6 text-[9px]" />{f}<X className="size-3.5" />
              </Chip>
            ))}
          </div>
        )}
      </div>
      <Btn type="submit" className="w-full" disabled={!ready || create.isPending}>{create.isPending ? 'Creating…' : 'Create group'}</Btn>
    </form>
  )
}
