'use client'
import { getInitials, cn } from '@/lib/utils'
import { Empty, Panel } from '@/components/money/kit'

const FACES = ['#6d5ae6', '#d9468f', '#e0692f', '#15936f', '#2b7fd4', '#9b51c9', '#b4810a', '#c8444f']

/** Each member keeps one colour everywhere in the group. */
export function Face({ id, name, className, faded }: { id: number; name: string; className?: string; faded?: boolean }) {
  return (
    <span aria-hidden="true" title={name} style={{ background: FACES[id % FACES.length] }}
      className={cn('flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white', faded && 'opacity-40 grayscale', className)}>
      {getInitials(name.trim()) || '?'}
    </span>
  )
}

export function FaceStack({ people, className }: { people: { id: number; display_name: string }[]; className?: string }) {
  return (
    <span className={cn('flex items-center', className)}>
      {people.slice(0, 5).map(p => <Face key={p.id} id={p.id} name={p.display_name} className="-ml-1.5 size-7 text-[10px] ring-2 ring-card first:ml-0" />)}
      {people.length > 5 && <span className="ml-1 text-xs font-semibold text-muted-foreground">+{people.length - 5}</span>}
    </span>
  )
}

export function SetupNeeded() {
  return (
    <Panel>
      <Empty icon="🧰" title="One setup step left" hint="Run supabase/groups.sql once in the Supabase SQL editor, then reload this page." />
    </Panel>
  )
}
