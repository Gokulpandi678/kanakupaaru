'use client'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Btn, Chip, Empty, Field, Loading, LoadError, Modal, Page, Panel, Segmented, Tile, Confirm } from '@/components/money/kit'
import { EMOJI_CHOICES, guessEmoji, useCategoryEmoji } from '@/components/money/shared'
import { check, currentUserId, monthSummary } from '@/lib/money'
import { createClient } from '@/lib/supabase/client'
import { usePrefs } from '@/lib/prefs'
import { saveSettings } from '@/lib/settings-sync'
import { errorToast, useFormat, useMoney, useWrite } from '@/lib/use-money'
import type { Category, CategoryKind } from '@/lib/supabase/types'

const STARTERS: Record<CategoryKind, string[]> = {
  expense: ['Food', 'Groceries', 'Transport', 'Fuel', 'Rent', 'Bills', 'Shopping', 'Health', 'Entertainment'],
  income: ['Salary', 'Freelance', 'Interest', 'Gift'],
}

export default function CategoriesPage() {
  const { categories, entries, loading, error } = useMoney()
  const emoji = useCategoryEmoji()
  const fmt = useFormat()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [editing, setEditing] = useState<Category | 'new' | null>(null)

  const addStarter = useWrite(async (name: string) => {
    check((await createClient().from('categories').insert({ user_id: await currentUserId(), name, kind, archived: false })).error)
  })

  if (loading) return <Loading />
  if (error) return <LoadError error={error} />

  const shown = categories.filter(c => c.kind === kind)
  const spent = new Map(monthSummary(entries).categories.map(c => [c.id, c.value]))
  const missing = STARTERS[kind].filter(n => !categories.some(c => c.name.toLowerCase() === n.toLowerCase()))

  return (
    <Page title="Categories" subtitle="Name them your way and pick an icon" action={<Btn onClick={() => setEditing('new')}><Plus />New</Btn>}>
      <Segmented value={kind} onChange={setKind} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} />
      {shown.length === 0 && <Panel><Empty icon="🏷️" title="No categories yet" hint="Tap a suggestion below to add it in one go." /></Panel>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {shown.map(c => (
          <button key={c.id} type="button" onClick={() => setEditing(c)} className="flex items-center gap-2 rounded-2xl border bg-card p-2 md:rounded-xl text-left transition hover:border-ring hover:shadow-sm">
            <Tile>{emoji(c)}</Tile>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">{c.name}</span>
              <span className="tnum block truncate text-xs text-muted-foreground">{spent.get(c.id) ? `${fmt(spent.get(c.id)!)} this month` : 'Tap to edit'}</span>
            </span>
          </button>
        ))}
      </div>
      {missing.length > 0 && (
        <Panel title="Quick add">
          <div className="flex flex-wrap gap-2">
            {missing.map(n => <Chip key={n} disabled={addStarter.isPending} onClick={() => addStarter.mutate(n)}>{guessEmoji(n)} {n} <Plus className="size-3.5 text-muted-foreground" /></Chip>)}
          </div>
        </Panel>
      )}
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'New category' : 'Edit category'}>
        {editing && <CategoryForm category={editing === 'new' ? null : editing} kind={kind} onDone={() => setEditing(null)} />}
      </Modal>
    </Page>
  )
}

function CategoryForm({ category, kind, onDone }: { category: Category | null; kind: CategoryKind; onDone: () => void }) {
  const emojis = usePrefs(s => s.emojis)
  const [name, setName] = useState(category?.name ?? '')
  const [picked, setPicked] = useState(category ? emojis[category.id] ?? '' : '')
  const icon = picked || guessEmoji(name)

  const save = useWrite(async (archived: boolean) => {
    const db = createClient().from('categories')
    const res = category
      ? await db.update({ name: name.trim(), archived }).eq('id', category.id).select().single()
      : await db.insert({ user_id: await currentUserId(), name: name.trim(), kind, archived: false }).select().single()
    check(res.error)
    return res.data!.id as number
  }, id => {
    // The category is already saved, so a failed icon sync must not keep the form open
    if (picked) saveSettings({ emojis: { [id]: picked } }).catch(errorToast)
    onDone()
  })

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (name.trim() && !save.isPending) save.mutate(false) }}>
      <div className="flex items-end gap-3">
        <Tile className="size-11 text-2xl">{icon}</Tile>
        <div className="flex-1"><Field label="Name"><input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Coffee" className="field" /></Field></div>
      </div>
      <div className="grid grid-cols-8 gap-1">
        {EMOJI_CHOICES.map(e => <button key={e} type="button" aria-label={`Use icon ${e}`} aria-pressed={icon === e} onClick={() => setPicked(e)} className={`rounded-lg py-2 text-xl ${icon === e ? 'bg-accent ring-1 ring-primary' : 'hover:bg-muted'}`}>{e}</button>)}
      </div>
      <p className="text-xs text-muted-foreground">Icons are synced to your account.</p>
      <Btn type="submit" className="w-full" disabled={!name.trim() || save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Btn>
      {category && (
        <Confirm title="Archive category?" message="It will be hidden from your categories. Past entries are kept." action="Archive" onConfirm={() => save.mutate(true)}>
          {ask => <Btn variant="danger" className="w-full" disabled={save.isPending} onClick={ask}>Archive category</Btn>}
        </Confirm>
      )}
    </form>
  )
}
