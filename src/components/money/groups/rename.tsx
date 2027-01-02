'use client'
import { useState } from 'react'
import { Btn, Chip, Field } from '@/components/money/kit'
import { call, useGroupAction, type Group, type Member } from '@/lib/groups'
import { EMOJIS } from './create-group'

/** Renames the group (and its icon), or one member when `member` is given. */
export function RenameForm({ group, member, onDone }: { group: Group; member?: Member; onDone: () => void }) {
  const [name, setName] = useState(member ? member.display_name : group.name)
  const [emoji, setEmoji] = useState(group.emoji)
  const save = useGroupAction(() => member
    ? call('rename_member', { p_member: member.id, p_name: name.trim() })
    : call('rename_group', { p_group: group.id, p_name: name.trim(), p_emoji: emoji }), onDone)

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (name.trim() && !save.isPending) save.mutate() }}>
      {!member && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Group icon">
          {EMOJIS.map(e => <Chip key={e} active={e === emoji} className="text-lg" onClick={() => setEmoji(e)}>{e}</Chip>)}
        </div>
      )}
      <Field label={member ? 'Name in this group' : 'Group name'}><input autoFocus maxLength={40} value={name} onChange={e => setName(e.target.value)} className="field" /></Field>
      <Btn type="submit" className="w-full" disabled={!name.trim() || save.isPending}>{save.isPending ? 'Saving…' : 'Save name'}</Btn>
    </form>
  )
}
