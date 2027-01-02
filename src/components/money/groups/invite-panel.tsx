'use client'
import { Copy, Link2, MessageCircle, Share2 } from 'lucide-react'
import { toast } from '@/components/ui/toast'
import { Btn, Confirm, Panel } from '@/components/money/kit'
import { call, useGroupAction, type Group } from '@/lib/groups'
import { formatDate } from '@/lib/utils'

/** The owner makes, shares and cancels the group's one live invite link. */
export function InvitePanel({ group }: { group: Group }) {
  const create = useGroupAction(() => call('create_invite', { p_group: group.id }))
  const revoke = useGroupAction(() => call('revoke_invite', { p_group: group.id }))

  if (!group.invite) {
    return (
      <Panel title="Invite friends">
        <p className="mb-2 text-sm text-muted-foreground">Make a link and send it. Friends open it, sign in and pick their name.</p>
        <Btn className="w-full" disabled={create.isPending} onClick={() => create.mutate()}><Link2 />{create.isPending ? 'Making link…' : 'Create invite link'}</Btn>
      </Panel>
    )
  }

  const link = `${location.origin}/join/${group.invite.token}`
  const text = `Join our "${group.name}" group on Kanakupaaru to split expenses:`
  const copy = () => navigator.clipboard.writeText(link)
    .then(() => toast.add({ type: 'success', title: 'Link copied' }))
    .catch(() => toast.add({ type: 'error', title: 'Could not copy', description: 'Select the link and copy it.' }))
  // Closing the share sheet rejects, which needs no message
  const share = () => { if (navigator.share) void navigator.share({ text, url: link }).catch(() => {}); else void copy() }

  return (
    <Panel title="Invite friends">
      <p className="rounded-lg border border-dashed bg-muted px-2.5 py-2 font-mono text-xs break-all select-all">{link}</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Btn onClick={share}><Share2 />Share</Btn>
        <a href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`} target="_blank" rel="noreferrer"
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-accent text-sm font-semibold text-accent-foreground md:h-9 md:rounded-lg"><MessageCircle className="size-4" />WhatsApp</a>
        <Btn variant="soft" onClick={() => void copy()}><Copy />Copy</Btn>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Works until {formatDate(group.invite.expires_at)}</span>
        <Confirm title="Cancel this link?" message="Nobody new can join with it. You can make another one." action="Cancel link" onConfirm={() => revoke.mutate()}>
          {ask => <button type="button" onClick={ask} className="py-1 font-semibold text-destructive">Cancel link</button>}
        </Confirm>
      </div>
    </Panel>
  )
}
