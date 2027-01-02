'use client'
import { Fragment, useState } from 'react'
import Link from 'next/link'
import { useTheme } from 'next-themes'
import { ArrowDown, ArrowUp, Check, Download, LogOut, Tag } from 'lucide-react'
import { BAR_SLOTS, orderNav, useSignOut } from '@/components/money/app-shell'
import { Btn, Page, Panel, Segmented, Confirm } from '@/components/money/kit'
import { ExportReport } from '@/components/money/export-report'
import { Switch } from '@/components/ui/switch'
import { toast } from '@/components/ui/toast'
import { ACCENTS, STYLES, usePrefs, WIDGETS } from '@/lib/prefs'
import { saveSettings } from '@/lib/settings-sync'
import { errorToast, useMoney } from '@/lib/use-money'
import { parsePaise, todayISO } from '@/lib/utils'

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { accent, style, monthlyBudget, widgets, hideAmounts, navOrder, set } = usePrefs()
  const nav = orderNav(navOrder)
  const { entries, loading } = useMoney()
  const signOut = useSignOut()
  const [budget, setBudget] = useState<string | null>(null)

  async function saveBudget(e: React.FormEvent) {
    e.preventDefault()
    try {
      const synced = await saveSettings({ monthlyBudget: parsePaise(budget ?? '') })
      setBudget(null)
      toast.add({ type: 'success', title: 'Budget saved', description: synced ? undefined : 'On this device only. Run supabase/schema.sql to sync it.' })
    } catch (error) { errorToast(error) }
  }

  function move(i: number, by: number) {
    const next = [...widgets]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    set({ widgets: next })
  }

  function moveLink(i: number, by: number) {
    const next = nav.map(n => n.href)
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    set({ navOrder: next })
  }

  function exportCsv() {
    // Quote every cell and defuse spreadsheet formulas
    const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`
    const rows = [['Date', 'Type', 'Title', 'Details', 'Amount', 'My share'], ...entries.map(e => [e.date, e.kind, e.title, e.subtitle, e.amount / 100, e.mine / 100])]
    const url = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `money-${todayISO()}.csv` })
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Page title="Settings" subtitle="Make it yours">
      <div className="gap-3 space-y-3 lg:columns-2 2xl:columns-3 [&>section]:break-inside-avoid">
      <Panel title="Look">
        <Segmented value={theme ?? 'system'} onChange={setTheme} options={[{ value: 'light', label: '☀️ Light' }, { value: 'dark', label: '🌙 Dark' }, { value: 'system', label: '💻 Auto' }]} />
        <p className="mt-3 mb-1.5 text-xs font-semibold text-muted-foreground">Style</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {STYLES.map(t => (
            <button key={t.id} type="button" data-ui="chip" aria-pressed={style === t.id} onClick={() => set({ style: t.id })} className="rounded-xl border p-2 text-left aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary">
              <span className="mb-1 flex h-6 overflow-hidden rounded border">{t.swatch.map(c => <span key={c} className="flex-1" style={{ background: c }} />)}</span>
              <span className="block text-sm font-bold">{t.label}</span>
              <span className="block text-xs text-muted-foreground">{t.hint}</span>
            </button>
          ))}
        </div>
        {style === 'modern' && (
          <>
            <p className="mt-3 text-xs font-semibold text-muted-foreground">Accent colour</p>
        <div className="mt-1.5 flex flex-wrap gap-3">
          {ACCENTS.map(a => (
            <button key={a.id} type="button" aria-label={`${a.id} accent`} aria-pressed={accent === a.id} onClick={() => set({ accent: a.id })} className="flex size-9 items-center justify-center rounded-full text-white ring-offset-2 ring-offset-card aria-pressed:ring-2 aria-pressed:ring-foreground" style={{ background: `oklch(0.55 0.2 ${a.hue})` }}>
              {accent === a.id && <Check className="size-5" />}
            </button>
          ))}
        </div>
          </>
        )}
        <label className="mt-3 flex items-center justify-between gap-3 text-sm font-semibold">
          Hide amounts (privacy)
          <Switch checked={hideAmounts} onCheckedChange={v => set({ hideAmounts: v })} />
        </label>
      </Panel>

      <Panel title="Monthly budget">
        <form className="flex gap-2" onSubmit={saveBudget}>
          <input inputMode="decimal" aria-label="Monthly budget in rupees" value={budget ?? (monthlyBudget ? String(monthlyBudget / 100) : '')} onChange={e => setBudget(e.target.value)} placeholder="e.g. 30000" className="field tnum" />
          <Btn type="submit" disabled={budget === null}>Save</Btn>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">Leave empty to turn off. Synced to your account.</p>
      </Panel>

      <Panel title="Menu order" action={navOrder.length > 0 && <button type="button" onClick={() => set({ navOrder: [] })} className="text-xs font-semibold text-primary">Reset</button>}>
        <p className="mb-1.5 text-xs text-muted-foreground">Sets the sidebar order. On phones the first {BAR_SLOTS} sit in the bottom bar and the rest are under More.</p>
        <ul>
          {nav.map(({ href, label, icon: Icon }, i) => (
            <Fragment key={href}>
              {i === BAR_SLOTS && <li className="my-1 border-t border-dashed pt-1 text-xs font-semibold text-muted-foreground md:hidden">Under More</li>}
              <li className="flex items-center gap-2 py-0.5">
                <Icon className="size-4.5 text-muted-foreground" />
                <span className="flex-1 text-sm font-semibold">{label}</span>
                <Btn variant="ghost" className="h-9 px-2" aria-label={`Move ${label} up in the menu`} disabled={i === 0} onClick={() => moveLink(i, -1)}><ArrowUp /></Btn>
                <Btn variant="ghost" className="h-9 px-2" aria-label={`Move ${label} down in the menu`} disabled={i === nav.length - 1} onClick={() => moveLink(i, 1)}><ArrowDown /></Btn>
              </li>
            </Fragment>
          ))}
        </ul>
      </Panel>

      <Panel title="Home screen" className="scroll-mt-4">
        <ul id="home">
          {widgets.map((w, i) => (
            <li key={w.id} className="flex items-center gap-2 py-0.5">
              <span className="flex-1 text-sm font-semibold">{WIDGETS[w.id]}</span>
              <Btn variant="ghost" className="h-9 px-2" aria-label={`Move ${WIDGETS[w.id]} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Btn>
              <Btn variant="ghost" className="h-9 px-2" aria-label={`Move ${WIDGETS[w.id]} down`} disabled={i === widgets.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Btn>
              <Switch aria-label={`Show ${WIDGETS[w.id]}`} checked={w.on} onCheckedChange={on => set({ widgets: widgets.map(x => x.id === w.id ? { ...x, on } : x) })} />
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Your data">
        <div className="flex flex-wrap gap-2">
          <Link href="/categories"><Btn variant="soft"><Tag />Categories</Btn></Link>
          <Btn variant="soft" disabled={loading || entries.length === 0} onClick={exportCsv}><Download />Export CSV</Btn>
          <ExportReport />
          <Confirm title="Sign out?" message="You will need to sign in again to see your money." action="Sign out" onConfirm={signOut}>
            {ask => <Btn variant="danger" onClick={ask}><LogOut />Sign out</Btn>}
          </Confirm>
        </div>
      </Panel>
      </div>
    </Page>
  )
}
