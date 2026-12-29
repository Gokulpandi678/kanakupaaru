'use client'
import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link2, RefreshCw, Unplug } from 'lucide-react'
import { InvestmentSummary } from '@/components/money/investment-summary'
import { Btn, Confirm, Empty, Field, Loading, Page, Panel } from '@/components/money/kit'
import { toast } from '@/components/ui/toast'
import { summarise, type Portfolio, type Trade } from '@/lib/investments'
import { createClient } from '@/lib/supabase/client'
import { errorToast, useFormat } from '@/lib/use-money'
import { cn, todayISO } from '@/lib/utils'

async function api<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(`/api/broker/dhan/${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined)
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw new Error(data?.error ?? 'Something went wrong. Please try again.')
  return data as T
}

async function savedTrades() {
  const rows: Trade[] = []
  // The database returns at most 1000 rows at a time
  for (let from = 0; ; from += 1000) {
    const { data, error } = await createClient().from('broker_trades').select('*').order('traded_at', { ascending: false }).order('trade_key').range(from, from + 999)
    if (error) {
      if (['42P01', 'PGRST205'].includes(error.code)) return { ready: false, rows }
      throw new Error(error.message)
    }
    rows.push(...(data as Trade[]))
    if (data.length < 1000) return { ready: true, rows }
  }
}

const tone = (paise: number) => paise < 0 ? 'text-negative' : paise > 0 ? 'text-positive' : ''

const percent = (part: number, whole: number) => whole ? `${part > 0 ? '+' : ''}${((part / whole) * 100).toFixed(2)}%` : '–'
const signed = (paise: number, fmt: (p: number) => string) => `${paise > 0 ? '+' : ''}${fmt(paise)}`

/** A trading-style table: the first column is text and stays put when the numbers scroll sideways; the rest are right-aligned. */
function Grid({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="-mx-3 overflow-x-auto">
      <table className="tnum w-full text-right text-sm whitespace-nowrap [&_td]:px-3 [&_td]:py-1.5 [&_th]:px-3 [&_th]:py-1.5 [&_tr>*:first-child]:sticky [&_tr>*:first-child]:left-0 [&_tr>*:first-child]:bg-card [&_tr>*:first-child]:text-left">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b">{head.map(h => <th key={h} scope="col" className="font-semibold">{h}</th>)}</tr>
        </thead>
        {children}
      </table>
    </div>
  )
}

export default function InvestmentsPage() {
  const qc = useQueryClient()
  const loginError = useSearchParams().get('error')
  const account = useQuery({ queryKey: ['dhan'], queryFn: () => api<{ connected: false } | ({ connected: true } & Portfolio)>('portfolio'), retry: false })
  const refresh = () => qc.invalidateQueries({ queryKey: ['dhan'] })
  const disconnect = useMutation({ mutationFn: () => api('disconnect', {}), onSuccess: refresh, onError: errorToast })
  const connected = account.data?.connected === true

  return (
    <Page title="Investment Portfolio" subtitle="Your Dhan account" action={connected && (
      <Btn variant="soft" onClick={() => void account.refetch()} disabled={account.isFetching} aria-label="Refresh"><RefreshCw className={cn(account.isFetching && 'animate-spin')} />Refresh</Btn>
    )}>
      <InvestmentSummary showBalance />
      {loginError && !connected && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">{loginError}</p>}
      {account.isPending ? <Loading /> : account.error ? (
        <>
          <Panel><Empty icon="⚠️" title="Couldn't read your Dhan account" hint={account.error.message} action={<Btn onClick={() => void account.refetch()}>Try again</Btn>} /></Panel>
          <Connect onDone={refresh} />
        </>
      ) : account.data.connected ? <Account data={account.data} /> : <Connect onDone={refresh} />}
      <History connected={connected} />
      {connected && (
        <Confirm title="Disconnect Dhan?" message="Trades already saved stay here." action="Disconnect" onConfirm={() => disconnect.mutate()}>
          {ask => <Btn variant="ghost" onClick={ask}><Unplug />Disconnect Dhan</Btn>}
        </Confirm>
      )}
    </Page>
  )
}

function Connect({ onDone }: { onDone: () => void }) {
  const [token, setToken] = useState('')
  const paste = useMutation({ mutationFn: () => api('token', { token: token.trim() }), onSuccess: () => { setToken(''); onDone() }, onError: errorToast })

  return (
    <Panel title="Connect Dhan">
      <p className="mb-3 text-sm text-muted-foreground">You sign in on Dhan&apos;s own page. This app only reads your account and never places orders. A connection lasts up to 24 hours.</p>
      {/* A plain link: the route sends the browser on to Dhan */}
      <a href="/api/broker/dhan/connect"><Btn><Link2 />Sign in with Dhan</Btn></a>
      <form className="mt-4 space-y-2 border-t pt-3" onSubmit={e => { e.preventDefault(); if (token.trim()) paste.mutate() }}>
        <Field label="Or paste an access token from web.dhan.co → Profile → Trading & Data APIs">
          <input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} className="field" />
        </Field>
        <Btn type="submit" variant="soft" disabled={!token.trim() || paste.isPending}>{paste.isPending ? 'Checking…' : 'Use token'}</Btn>
      </form>
    </Panel>
  )
}

function Account({ data }: { data: Portfolio }) {
  const fmt = useFormat()
  const { rows, invested, value, gain, unpriced } = summarise(data.holdings)
  const stats = [
    ['Current value', fmt(value)],
    ['Invested', fmt(invested)],
    ['Gain or loss', `${fmt(gain)}${invested ? ` (${((gain / invested) * 100).toFixed(1)}%)` : ''}`, tone(gain)],
    ['Available cash', data.funds ? fmt(data.funds.availablePaise) : 'Not available'],
  ]

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, text, className]) => (
          <Panel key={label}><p className="text-xs font-semibold text-muted-foreground">{label}</p><p className={cn('tnum text-lg font-extrabold', className)}>{text}</p></Panel>
        ))}
      </div>

      <Panel title={`Holdings (${rows.length})`}>
        {rows.length === 0 ? <Empty icon="📭" title="No holdings" /> : (
          <Grid head={['Instrument', 'Qty', 'Avg price', 'LTP', 'Invested', 'Current', 'P&L', 'P&L %', 'Weight']}>
            <tbody className="divide-y">
              {rows.map(h => (
                <tr key={h.securityId}>
                  <td className="font-bold">{h.symbol}</td>
                  <td>{h.quantity}</td>
                  <td>{fmt(h.averagePaise)}</td>
                  <td>{h.lastPaise === null ? '–' : fmt(h.lastPaise)}</td>
                  <td>{fmt(h.invested)}</td>
                  <td className="font-bold">{fmt(h.value)}</td>
                  <td className={cn('font-bold', tone(h.gain))}>{h.lastPaise === null ? '–' : signed(h.gain, fmt)}</td>
                  <td className={tone(h.gain)}>{h.lastPaise === null ? '–' : percent(h.gain, h.invested)}</td>
                  <td className="text-muted-foreground">{value ? Math.round((h.value / value) * 100) : 0}%</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 font-extrabold">
              <tr>
                <td>Total</td>
                <td colSpan={3} />
                <td>{fmt(invested)}</td>
                <td>{fmt(value)}</td>
                <td className={tone(gain)}>{signed(gain, fmt)}</td>
                <td className={tone(gain)}>{percent(gain, invested)}</td>
                <td />
              </tr>
            </tfoot>
          </Grid>
        )}
        {unpriced > 0 && <p className="mt-2 text-xs text-muted-foreground">{unpriced} without a price from Dhan, counted at cost.</p>}
      </Panel>

      {(data.positions === null || data.positions.length > 0) && <Positions positions={data.positions} />}
    </>
  )
}

function Positions({ positions }: { positions: Portfolio['positions'] }) {
  const fmt = useFormat()
  const booked = positions?.reduce((sum, p) => sum + p.realisedPaise, 0) ?? 0
  const open = positions?.reduce((sum, p) => sum + p.unrealisedPaise, 0) ?? 0
  const money = (paise: number, className?: string) => <td className={cn(tone(paise), className)}>{signed(paise, fmt)}</td>

  return (
    <Panel title="Today's positions">
      {positions === null ? <p className="text-sm text-muted-foreground">Could not be read just now.</p> : (
        <Grid head={['Instrument', 'Side', 'Product', 'Qty', 'Booked P&L', 'Open P&L', 'Total P&L']}>
          <tbody className="divide-y">
            {positions.map(p => (
              <tr key={`${p.segment}-${p.product}-${p.symbol}`}>
                <td className="font-bold">{p.symbol}</td>
                <td className="text-xs font-semibold text-muted-foreground">{p.side}</td>
                <td className="text-xs text-muted-foreground">{p.product}</td>
                <td>{p.quantity}</td>
                {money(p.realisedPaise)}
                {money(p.unrealisedPaise)}
                {money(p.realisedPaise + p.unrealisedPaise, 'font-bold')}
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 font-extrabold">
            <tr>
              <td>Total</td>
              <td colSpan={3} />
              {money(booked)}
              {money(open)}
              {money(booked + open)}
            </tr>
          </tfoot>
        </Grid>
      )}
    </Panel>
  )
}

function History({ connected }: { connected: boolean }) {
  const qc = useQueryClient()
  const fmt = useFormat()
  const [from, setFrom] = useState(() => `${Number(todayISO().slice(0, 4)) - 1}-04-01`)
  const [shown, setShown] = useState(50)
  const saved = useQuery({ queryKey: ['broker-trades'], queryFn: savedTrades })
  const sync = useMutation({
    mutationFn: () => api<{ found: number }>('trades', { from, to: todayISO() }),
    onSuccess: ({ found }) => toast.add({ type: 'success', title: found ? `${found} trades saved` : 'No trades in that period' }),
    onError: errorToast,
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: ['broker-trades'] }), qc.invalidateQueries({ queryKey: ['dhan'] })]),
  })

  const rows = saved.data?.rows ?? []
  const charges = rows.reduce((sum, t) => sum + t.charges_paise, 0)

  return (
    <Panel title="Trade history">
      {connected && (
        <form className="mb-2 flex items-end gap-2" onSubmit={e => { e.preventDefault(); sync.mutate() }}>
          <Field label="Fetch trades from"><input type="date" required max={todayISO()} value={from} onChange={e => setFrom(e.target.value)} className="field" /></Field>
          <Btn type="submit" disabled={sync.isPending}>{sync.isPending ? 'Fetching…' : 'Sync'}</Btn>
        </form>
      )}
      {saved.error ? <p className="text-sm text-destructive">{saved.error.message}</p>
        : saved.data && !saved.data.ready ? <p className="text-sm text-muted-foreground">Run supabase/schema.sql in the Supabase SQL Editor to store trades.</p>
        : rows.length === 0 ? <p className="py-2 text-sm text-muted-foreground">{saved.isPending ? 'Loading…' : 'No trades saved yet.'}</p>
        : (
          <>
            <p className="mb-1 text-xs text-muted-foreground">{rows.length} trades · charges and taxes {fmt(charges)}</p>
            <Grid head={['Instrument', 'Date', 'Side', 'Product', 'Qty', 'Price', 'Value']}>
              <tbody className="divide-y">
                {rows.slice(0, shown).map(t => (
                  <tr key={t.trade_key}>
                    <td className="font-bold">{t.symbol}</td>
                    <td className="text-muted-foreground">{t.traded_at.slice(0, 10)}</td>
                    <td className={cn('text-xs font-bold', t.side === 'BUY' ? 'text-positive' : 'text-negative')}>{t.side}</td>
                    <td className="text-xs text-muted-foreground">{t.product}</td>
                    <td>{t.quantity}</td>
                    <td>{fmt(t.price_paise)}</td>
                    <td className="font-bold">{fmt(Math.round(t.quantity * t.price_paise))}</td>
                  </tr>
                ))}
              </tbody>
            </Grid>
            {rows.length > shown && <Btn variant="soft" className="mt-2 w-full" onClick={() => setShown(shown + 100)}>Show more</Btn>}
          </>
        )}
    </Panel>
  )
}
