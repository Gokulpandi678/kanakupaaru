'use client'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Bell, Check, Pencil, Plus } from 'lucide-react'
import { Btn, Chip, Empty, Field, Loading, LoadError, Modal, Page, Panel, Segmented, Confirm } from '@/components/money/kit'
import { AlertTag, useReminderText } from '@/components/money/alerts'
import { SettleModal, type SettleTarget } from '@/components/money/settle'
import { useCategoryEmoji } from '@/components/money/shared'
import { useFresh, usePrefs } from '@/lib/prefs'
import { toast } from '@/components/ui/toast'
import { check, currentUserId } from '@/lib/money'
import { budgetStatus, daysBetween, nextDue, useReminders } from '@/lib/reminders'
import { createClient } from '@/lib/supabase/client'
import type { Reminder } from '@/lib/supabase/types'
import { useFormat, useMoney, useWrite } from '@/lib/use-money'
import { useQueryClient } from '@tanstack/react-query'
import { cn, formatDate, parsePaise, todayISO } from '@/lib/utils'

type Kind = 'budget' | 'pay' | 'collect'

function useRefresh() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['reminders'] })
}

// Browser permission isn't React state, so subscribe to it
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const permission = () => ('Notification' in window ? Notification.permission : 'unsupported')

export default function RemindersPage() {
  const { reminders, alerts, today, missingTable, loading, error } = useReminders()
  const money = useMoney()
  const fmt = useFormat()
  const emoji = useCategoryEmoji()
  const title = useReminderText()
  const refresh = useRefresh()
  const [editing, setEditing] = useState<Reminder | Kind | null>(null)
  const [settling, setSettling] = useState<{ target: SettleTarget; reminder: Reminder } | null>(null)
  const allowed = useSyncExternalStore(subscribe, permission, () => 'default')

  // Opening this screen counts as seeing everything on it, which clears the badge
  useEffect(() => {
    const { seenAlerts, set } = usePrefs.getState()
    const unseen = alerts.map(a => a.key).filter(k => !seenAlerts.includes(k))
    if (!unseen.length) return
    useFresh.getState().add(unseen)
    set({ seenAlerts: [...seenAlerts, ...unseen].slice(-200) })
  }, [alerts])
  const tag = (r: Reminder) => {
    const alert = alerts.find(a => a.reminder.id === r.id)
    return alert && <AlertTag alert={alert} />
  }

  // Repeating reminders move to the next date; one-off ones are finished
  const done = useWrite(async (r: Reminder) => {
    const patch = r.repeat === 'none' ? { active: false } : { due_date: nextDue(r.due_date!, r.repeat, r.start_date ?? r.due_date!) }
    check((await createClient().from('reminders').update(patch).eq('id', r.id)).error)
  }, () => { void refresh(); toast.add({ type: 'success', title: 'Marked as done' }) })

  async function enable() {
    await Notification.requestPermission()
    listeners.forEach(l => l())
  }

  if (loading || money.loading || !today) return <Loading />
  if (error || money.error) return <LoadError error={(error ?? money.error)!} />
  if (missingTable) {
    return (
      <Page title="Reminders">
        <Panel><Empty icon="🛠️" title="One setup step left" hint="Run supabase/schema.sql again in the Supabase SQL Editor to create the reminders table. Your data is not touched." action={<Btn onClick={() => location.reload()}>Done, reload</Btn>} /></Panel>
      </Page>
    )
  }

  const active = reminders.filter(r => r.active)
  const limits = active.filter(r => r.kind === 'budget')
  const payments = active.filter(r => r.kind !== 'budget').sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''))
  const edit = (r: Reminder) => <button type="button" aria-label={`Edit ${title(r)}`} onClick={() => setEditing(r)} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></button>

  return (
    <Page title="Reminders" subtitle="Spending limits and payments" action={<Btn onClick={() => setEditing('budget')}><Plus />New</Btn>}>
      {allowed !== 'granted' && allowed !== 'unsupported' && (
        <Panel className="flex flex-wrap items-center gap-2">
          <Bell className="size-5 text-primary" />
          <p className="min-w-0 flex-1 basis-48 text-sm">{allowed === 'denied' ? 'Notifications are blocked. Allow them for this site in your browser settings.' : 'Get a notification on this device when something needs attention.'}</p>
          {allowed === 'default' && <Btn onClick={enable}>Turn on notifications</Btn>}
        </Panel>
      )}

      <div className="grid grid-cols-3 gap-2">
        {([['budget', '🎯', 'Spending limit'], ['pay', '💸', 'I need to pay'], ['collect', '🤝', 'Pay me back']] as const).map(([kind, icon, label]) => (
          <button key={kind} type="button" onClick={() => setEditing(kind)} className="rounded-2xl border bg-card p-2.5 text-xs font-semibold transition hover:border-ring active:scale-95 md:rounded-xl md:text-sm">
            <span className="block text-xl">{icon}</span>{label}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-2">
        <Panel title="Spending limits">
          {limits.length === 0 && <p className="py-2 text-sm text-muted-foreground">No limits yet. For example, ₹3,000 a week on food.</p>}
          {limits.map(r => {
            const s = budgetStatus(r, money.entries, today)
            const category = money.data.categories.find(c => c.id === r.category_id)
            const over = s.spent >= r.amount
            return (
              <div key={r.id} className="border-b py-2 last:border-0">
                <div className="flex items-center gap-2">
                  <span>{category ? emoji(category) : '🎯'}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{title(r)}</p>
                    <p className="truncate text-xs text-muted-foreground">{r.period === 'custom' ? `${formatDate(s.from)} to ${formatDate(s.to)}${s.live ? '' : today > s.to ? ' · ended' : ' · not started'}` : r.period === 'week' ? 'Every week' : 'Every month'} · alert at {r.alert_percent}%</p>
                  </div>
                  {tag(r)}
                  {edit(r)}
                </div>
                <div role="meter" aria-label={`${title(r)} used`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(s.percent, 100)} className="my-1 h-2 overflow-hidden rounded-full bg-muted">
                  <div className={cn('h-full rounded-full', over ? 'bg-negative' : s.percent >= r.alert_percent ? 'bg-warning' : 'bg-positive')} style={{ width: `${Math.min(s.percent, 100)}%` }} />
                </div>
                <p className="tnum flex justify-between text-xs"><span>{fmt(s.spent)} of {fmt(r.amount)}</span><span className={cn('font-bold', over && 'text-negative')}>{over ? `${fmt(s.spent - r.amount)} over` : `${fmt(r.amount - s.spent)} left`}</span></p>
              </div>
            )
          })}
        </Panel>

        <Panel title="Payments">
          {payments.length === 0 && <p className="py-2 text-sm text-muted-foreground">Nothing scheduled. Add who you need to pay, or who should pay you.</p>}
          {payments.map(r => {
            const days = daysBetween(today, r.due_date!)
            const person = money.data.people.find(p => p.id === r.person_id)
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b py-2 last:border-0">
                <span>{r.kind === 'pay' ? '💸' : '🤝'}</span>
                <div className="min-w-0 flex-1 basis-36">
                  <p className="flex items-center gap-1.5 text-sm font-semibold"><span className="truncate">{title(r)}</span>{tag(r)}</p>
                  <p className={cn('truncate text-xs', days < 0 ? 'font-semibold text-negative' : days === 0 ? 'font-semibold text-due' : 'text-muted-foreground')}>
                    {days < 0 ? 'Overdue · ' : days === 0 ? 'Today · ' : ''}{formatDate(r.due_date!)}{r.repeat !== 'none' && ` · ${r.repeat}`}
                  </p>
                </div>
                <b className={cn('tnum text-sm', r.kind === 'pay' ? 'text-due' : 'text-info')}>{fmt(r.amount)}</b>
                <span className="ml-auto flex items-center gap-1">
                  {person && <Btn variant="soft" className="h-8" onClick={() => setSettling({ reminder: r, target: { id: person.id, name: person.name, balance: r.kind === 'collect' ? r.amount : -r.amount } })}>{r.kind === 'pay' ? 'Pay' : 'Received'}</Btn>}
                  <Btn variant="ghost" className="h-8 px-2" title="Mark done without recording money" aria-label={`Mark ${title(r)} done`} disabled={done.isPending} onClick={() => done.mutate(r)}><Check /></Btn>
                  {edit(r)}
                </span>
              </div>
            )
          })}
        </Panel>
      </div>

      <SettleModal person={settling?.target ?? null} onClose={() => setSettling(null)} onSaved={() => settling && done.mutate(settling.reminder)} />
      <Modal open={editing !== null} onClose={() => setEditing(null)} title={typeof editing === 'string' ? 'New reminder' : 'Edit reminder'}>
        {editing && <ReminderForm initial={editing} onDone={() => setEditing(null)} />}
      </Modal>
    </Page>
  )
}

function ReminderForm({ initial, onDone }: { initial: Reminder | Kind; onDone: () => void }) {
  const old = typeof initial === 'string' ? null : initial
  const { categories, people } = useMoney()
  const emoji = useCategoryEmoji()
  const refresh = useRefresh()
  const [kind, setKind] = useState<Kind>(old ? old.kind as Kind : initial as Kind)
  const [amount, setAmount] = useState(old ? String(old.amount / 100) : '')
  const [title, setTitle] = useState(old?.title ?? '')
  const [categoryId, setCategory] = useState(old?.category_id ?? null)
  const [personId, setPerson] = useState(old?.person_id ?? null)
  const [period, setPeriod] = useState(old?.period ?? 'month')
  const [from, setFrom] = useState(old?.start_date ?? todayISO())
  const [to, setTo] = useState(old?.end_date ?? todayISO())
  const [due, setDue] = useState(old?.due_date ?? todayISO())
  const [repeat, setRepeat] = useState(old?.repeat ?? 'none')
  const [percent, setPercent] = useState(old?.alert_percent ?? 80)
  const [newPerson, setNewPerson] = useState('')

  const paise = parsePaise(amount)
  const budget = kind === 'budget'
  const ready = paise > 0 && (budget ? period !== 'custom' || to >= from : personId !== null || title.trim() !== '')
  const finished = () => { void refresh(); onDone() }

  const save = useWrite(async () => {
    const row = {
      kind, amount: paise, title: title.trim(), active: true,
      category_id: budget ? categoryId : null,
      person_id: budget ? null : personId,
      period: budget ? period : null,
      // for payments, start_date remembers the original day of a monthly repeat
      start_date: budget ? (period === 'custom' ? from : null) : (old?.due_date === due ? old.start_date : due),
      end_date: budget && period === 'custom' ? to : null,
      due_date: budget ? null : due,
      repeat: budget ? 'none' : repeat,
      alert_percent: percent,
    }
    const db = createClient().from('reminders')
    check((old ? await db.update(row).eq('id', old.id) : await db.insert({ ...row, user_id: await currentUserId() })).error)
  }, finished)

  const remove = useWrite(async () => {
    check((await createClient().from('reminders').delete().eq('id', old!.id)).error)
  }, finished)

  const addPerson = useWrite(async () => {
    const { data, error } = await createClient().from('people').insert({ user_id: await currentUserId(), name: newPerson.trim(), phone: null, archived: false }).select().single()
    check(error)
    return data!.id
  }, id => { setPerson(id); setNewPerson('') })

  return (
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (ready && !save.isPending) save.mutate() }}>
      <Segmented value={kind} onChange={setKind} options={[{ value: 'budget', label: 'Spending' }, { value: 'pay', label: 'I pay' }, { value: 'collect', label: 'Pay me' }]} />
      <Field label={budget ? 'Spending limit (₹)' : 'Amount (₹)'}><input inputMode="decimal" autoFocus value={amount} onChange={e => setAmount(e.target.value)} placeholder="0" className="field tnum text-2xl! font-bold" /></Field>

      {budget ? (
        <>
          <Segmented value={period} onChange={setPeriod} options={[{ value: 'week', label: 'Weekly' }, { value: 'month', label: 'Monthly' }, { value: 'custom', label: 'Custom dates' }]} />
          {period === 'custom' && (
            <div className="flex gap-2">
              <Field label="From"><input type="date" value={from} onChange={e => e.target.value && setFrom(e.target.value)} className="field" /></Field>
              <Field label="To"><input type="date" value={to} min={from} onChange={e => e.target.value && setTo(e.target.value)} className="field" /></Field>
            </div>
          )}
          <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto p-0.5">
            <Chip active={categoryId === null} onClick={() => setCategory(null)}>All spending</Chip>
            {categories.filter(c => c.kind === 'expense').map(c => <Chip key={c.id} active={categoryId === c.id} onClick={() => setCategory(c.id)}>{emoji(c)} {c.name}</Chip>)}
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Alert me when I reach</p>
            <div className="flex gap-1.5">{[50, 80, 90, 100].map(p => <Chip key={p} active={percent === p} onClick={() => setPercent(p)}>{p}%</Chip>)}</div>
          </div>
        </>
      ) : (
        <>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">{kind === 'pay' ? 'Pay to' : 'Collect from'}</p>
            <div className="flex flex-wrap gap-1.5">
              {people.map(p => <Chip key={p.id} active={personId === p.id} onClick={() => setPerson(personId === p.id ? null : p.id)}>{p.name}</Chip>)}
            </div>
            <div className="mt-1.5 flex gap-1.5">
              <input aria-label="New person name" value={newPerson} onChange={e => setNewPerson(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (newPerson.trim() && !addPerson.isPending) addPerson.mutate() } }} placeholder="Add a new person" className="field" />
              <Btn variant="soft" disabled={!newPerson.trim() || addPerson.isPending} onClick={() => addPerson.mutate()}>Add</Btn>
            </div>
          </div>
          <div className="flex gap-2">
            <Field label="Remind on"><input type="date" value={due} onChange={e => e.target.value && setDue(e.target.value)} className="field" /></Field>
            <Field label="Repeat"><select value={repeat} onChange={e => setRepeat(e.target.value)} className="field"><option value="none">Once</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></Field>
          </div>
        </>
      )}

      <input aria-label="Name" value={title} onChange={e => setTitle(e.target.value)} placeholder={budget ? 'Name (optional)' : 'What for? (e.g. rent, EMI)'} className="field" />
      <Btn type="submit" className="w-full" disabled={!ready || save.isPending}>{save.isPending ? 'Saving…' : 'Save reminder'}</Btn>
      {old && (
        <Confirm title="Delete reminder?" message="This reminder will be removed for good." action="Delete" onConfirm={() => remove.mutate()}>
          {ask => <Btn variant="danger" className="w-full" disabled={remove.isPending} onClick={ask}>Delete reminder</Btn>}
        </Confirm>
      )}
    </form>
  )
}
