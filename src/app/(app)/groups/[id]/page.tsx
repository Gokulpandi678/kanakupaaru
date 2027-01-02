'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Pencil } from 'lucide-react'
import { Btn, Empty, Loading, LoadError, Modal, Page } from '@/components/money/kit'
import { SetupNeeded } from '@/components/money/groups/bits'
import { GroupDetail } from '@/components/money/groups/group-detail'
import { RenameForm } from '@/components/money/groups/rename'
import { useGroups } from '@/lib/groups'

export default function GroupPage() {
  const id = Number(useParams<{ id: string }>().id)
  const { groups, loading, error, notSetUp } = useGroups()
  const [renaming, setRenaming] = useState(false)

  if (loading) return <Loading />
  if (notSetUp) return <div className="p-4"><SetupNeeded /></div>
  if (error) return <LoadError error={error} />
  const group = groups.find(g => g.id === id)
  if (!group) return <div className="p-8"><Empty icon="🤷" title="Group not found" hint="It may have been removed, or you are no longer in it." action={<Link href="/groups"><Btn>Back to Groups</Btn></Link>} /></div>

  return (
    <Page title={`${group.emoji} ${group.name}`} back="/groups"
      action={group.me.role === 'owner' && <Btn variant="ghost" aria-label="Rename group" title="Rename group" onClick={() => setRenaming(true)}><Pencil /></Btn>}>
      <GroupDetail group={group} />
      <Modal open={renaming} onClose={() => setRenaming(false)} title="Rename group">
        {renaming && <RenameForm group={group} onDone={() => setRenaming(false)} />}
      </Modal>
    </Page>
  )
}
