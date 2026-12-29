'use client'
import Link from 'next/link'
import { investmentReturns, splitBalances } from '@/lib/money'
import { useQuickAdd } from '@/lib/prefs'
import { useFormat, useMoney } from '@/lib/use-money'
import { cn, monthISO } from '@/lib/utils'
import { Btn, Panel } from './kit'

/** Gains and losses you recorded, up to the end of `month`. */
export function InvestmentSummary({ month = monthISO(), showBalance = false }: { month?: string; showBalance?: boolean }) {
  const { accounts, accountBalance, entries, data } = useMoney()
  const fmt = useFormat()
  const open = useQuickAdd(s => s.open)
  const investments = accounts.filter(a => a.type === 'investment')
  // Archived accounts still count: their past gains happened
  if (!data.accounts.some(a => a.type === 'investment')) {
    return showBalance ? (
      <Panel title="Money in investments">
        <p className="text-sm text-muted-foreground">Add an account of type Investment in <Link href="/accounts" className="font-semibold text-primary">Accounts</Link>, then transfer money into it to track your gains and losses.</p>
      </Panel>
    ) : null
  }

  const year = Number(month.slice(0, 4)) - (Number(month.slice(5)) < 4 ? 1 : 0) // financial year starts in April
  const to = `${month}-31`
  const signed = (paise: number) => ({ text: `${paise > 0 ? '+' : ''}${fmt(paise)}`, tone: paise < 0 ? 'text-negative' : paise > 0 ? 'text-positive' : '' })
  const stats = [
    ...(showBalance ? [{ label: 'Invested now', text: fmt(splitBalances(accounts, accountBalance).invested), tone: '' }] : []),
    { label: month === monthISO() ? 'This month' : 'That month', ...signed(investmentReturns(entries, `${month}-01`, to)) },
    { label: `FY ${year}–${String(year + 1).slice(2)}`, ...signed(investmentReturns(entries, `${year}-04-01`, to)) },
    { label: 'All time', ...signed(investmentReturns(entries, '', to)) },
  ]

  return (
    <Panel title={showBalance ? 'Money in investments' : 'Investment returns'} action={showBalance && investments.length > 0 && (
      <Btn variant="soft" className="h-8" onClick={() => open({ kind: 'gain' })}>Update balance</Btn>
    )}>
      <dl className={cn('grid grid-cols-2 gap-2', showBalance ? 'sm:grid-cols-4' : 'sm:grid-cols-3')}>
        {stats.map(s => (
          <div key={s.label}>
            <dt className="text-xs font-semibold text-muted-foreground">{s.label}</dt>
            <dd className={cn('tnum text-lg font-extrabold break-words', s.tone)}>{s.text}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}
