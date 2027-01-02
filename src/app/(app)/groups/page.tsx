'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { Btn, Empty, Loading, LoadError, Page, Panel } from '@/components/money/kit'
import { FaceStack, SetupNeeded } from '@/components/money/groups/bits'
import { CreateGroup } from '@/components/money/groups/create-group'
import { useGroups } from '@/lib/groups'
import { useFormat } from '@/lib/use-money'
import { cn } from '@/lib/utils'

export default function GroupsPage() {
  const { groups, loading, error, notSetUp } = useGroups()
  const fmt = useFormat()
  const [creating, setCreating] = useState(false)

  if (loading) return <Loading />
  if (error && !notSetUp) return <LoadError error={error} />

  return (
    <Page title="Groups" subtitle="Split with friends" action={!notSetUp && <Btn onClick={() => setCreating(true)}><Plus />New group</Btn>}>
      {notSetUp && <SetupNeeded />}
      {!notSetUp && groups.length === 0 && (
        <Panel><Empty icon="🎟️" title="No groups yet" hint="Make one for a trip, a flat or a dinner gang. Invite friends with a link and everyone sees the same numbers." action={<Btn onClick={() => setCreating(true)}>Create your first group</Btn>} /></Panel>
      )}
      <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
        {groups.map(g => {
          const balance = g.balance.get(g.me.id) ?? 0
          return (
            <Link key={g.id} href={`/groups/${g.id}`} className="flex items-stretch overflow-hidden rounded-2xl border bg-card transition hover:border-ring active:scale-[0.99]">
              <span className="flex w-18 shrink-0 items-center justify-center border-r-2 border-dashed bg-accent text-3xl">{g.emoji}</span>
              <span className="min-w-0 flex-1 px-3 py-2.5">
                <span className="block truncate text-base font-extrabold">{g.name}</span>
                <span className={cn('tnum block text-sm font-semibold', balance > 0 ? 'text-positive' : balance < 0 ? 'text-negative' : 'text-muted-foreground')}>
                  {balance > 0 ? `you get ${fmt(balance)}` : balance < 0 ? `you owe ${fmt(-balance)}` : 'settled up'}
                </span>
                <FaceStack people={g.members} className="mt-1.5" />
              </span>
            </Link>
          )
        })}
      </div>
      <CreateGroup open={creating} onClose={() => setCreating(false)} />
    </Page>
  )
}
