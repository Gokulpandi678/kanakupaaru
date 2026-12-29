'use client'
import { ArrowLeftRight, Banknote, Building2, CreditCard, Handshake, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import type { Entry } from '@/lib/money'
import { usePrefs } from '@/lib/prefs'
import { useFormat } from '@/lib/use-money'
import { cn } from '@/lib/utils'
import { Tile } from './kit'

const GUESSES: [RegExp, string][] = [
  [/food|dining|lunch|dinner|restaurant|snack/i, '🍔'], [/grocer|vegetable|market/i, '🛒'], [/coffee|tea|chai/i, '☕'],
  [/travel|trip|flight|holiday/i, '✈️'], [/transport|cab|auto|bus|train|metro/i, '🚕'], [/fuel|petrol|diesel/i, '⛽'],
  [/rent|house|home/i, '🏠'], [/bill|electric|water|utility/i, '💡'], [/phone|mobile|recharge|internet/i, '📱'],
  [/shop|cloth/i, '🛍️'], [/health|medic|doctor|pharma/i, '💊'], [/fitness|gym|sport/i, '🏋️'],
  [/movie|entertain|game|fun/i, '🎬'], [/educat|book|course|school/i, '📚'], [/gift|donat/i, '🎁'],
  [/salary|wage|payroll/i, '💼'], [/invest|interest|dividend|saving/i, '📈'], [/freelance|business/i, '🧑‍💻'],
  [/emi|loan/i, '🏦'], [/pet/i, '🐾'], [/kid|child|baby/i, '🧸'],
]

export const EMOJI_CHOICES = ['🍔', '🛒', '☕', '🚕', '⛽', '✈️', '🏠', '💡', '📱', '🛍️', '💊', '🏋️', '🎬', '📚', '🎁', '💼', '📈', '🧑‍💻', '🏦', '🐾', '🧸', '💇', '🍺', '🏷️']

export function guessEmoji(name: string) {
  return GUESSES.find(([re]) => re.test(name))?.[1] ?? '🏷️'
}

export function useCategoryEmoji() {
  const emojis = usePrefs(s => s.emojis)
  return (category?: { id: number; name: string }) => category ? emojis[category.id] ?? guessEmoji(category.name) : '🧾'
}

export const ACCOUNT_TYPES = {
  bank: { label: 'Bank', icon: Building2 },
  cash: { label: 'Cash', icon: Banknote },
  wallet: { label: 'Wallet', icon: Wallet },
  card: { label: 'Card', icon: CreditCard },
  investment: { label: 'Investment', icon: TrendingUp },
} as const

export function AccountIcon({ type }: { type: string }) {
  const Icon = ACCOUNT_TYPES[type as keyof typeof ACCOUNT_TYPES]?.icon ?? Wallet
  return <Icon />
}

export const amountTone = ({ kind, amount }: Entry) => ({ income: 'text-positive', expense: 'text-negative', settlement: 'text-info', transfer: 'text-muted-foreground', gain: amount < 0 ? 'text-negative' : 'text-positive' })[kind]
export const amountSign = ({ kind, amount }: Entry) => kind === 'expense' || amount < 0 ? '−' : kind === 'income' || kind === 'gain' ? '+' : ''

export function EntryRow({ entry, emoji, onClick, trailing }: { entry: Entry; emoji: string; onClick?: () => void; trailing?: React.ReactNode }) {
  const fmt = useFormat()
  const body = (
    <>
      <Tile>{entry.kind === 'transfer' ? <ArrowLeftRight /> : entry.kind === 'settlement' ? <Handshake /> : entry.kind === 'gain' ? (entry.amount < 0 ? <TrendingDown /> : <TrendingUp />) : entry.kind === 'income' && entry.categoryId === null ? '💰' : emoji}</Tile>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{entry.title}</span>
        <span className="block truncate text-xs text-muted-foreground">{entry.subtitle}</span>
      </span>
      <span className="text-right">
        <span className={cn('tnum block text-sm font-bold', amountTone(entry))}>{amountSign(entry)}{fmt(Math.abs(entry.amount))}</span>
        {entry.kind === 'expense' && entry.mine !== entry.amount && <span className="tnum block text-xs text-muted-foreground">your share {fmt(entry.mine)}</span>}
      </span>
    </>
  )
  return (
    <div className="flex items-center gap-1">
      {onClick
        ? <button type="button" onClick={onClick} title="Repeat this entry" className="-mx-2 flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-muted">{body}</button>
        : <div className="flex min-w-0 flex-1 items-center gap-2.5 py-1.5">{body}</div>}
      {trailing}
    </div>
  )
}

/** Dense desktop view: one line per entry. */
export function EntryTable({ entries, categories, emoji, actions, onPick }: {
  entries: Entry[]
  categories: Map<number, { id: number; name: string }>
  emoji: (category?: { id: number; name: string }) => string
  actions?: (e: Entry) => React.ReactNode
  onPick?: (e: Entry) => void
}) {
  const fmt = useFormat()
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs text-muted-foreground">
        <tr className="border-b [&_th]:px-2 [&_th]:py-1.5 [&_th]:font-semibold">
          <th>Date</th><th>Description</th><th>Category</th><th className="hidden xl:table-cell">Details</th><th className="text-right">Amount</th>{actions && <th />}
        </tr>
      </thead>
      <tbody>
        {entries.map(e => {
          const category = categories.get(e.categoryId!)
          return (
            <tr key={e.key} onClick={onPick && (() => onPick(e))} title={onPick && 'Repeat this entry'} className={cn('border-b last:border-0 hover:bg-muted/60 [&_td]:px-2 [&_td]:py-1.5', onPick && 'cursor-pointer')}>
              <td className="tnum w-px whitespace-nowrap text-muted-foreground">{new Date(`${e.date}T00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</td>
              <td className="max-w-0 truncate font-semibold">{e.title}</td>
              <td className="whitespace-nowrap">{category ? `${emoji(category)} ${category.name}` : <span className="text-muted-foreground capitalize">{e.kind === 'gain' && e.amount < 0 ? 'loss' : e.kind}</span>}</td>
              <td className="hidden max-w-48 truncate text-muted-foreground xl:table-cell">{e.subtitle}</td>
              <td className={cn('tnum w-px text-right font-bold whitespace-nowrap', amountTone(e))}>{amountSign(e)}{fmt(Math.abs(e.amount))}</td>
              {actions && <td className="w-px whitespace-nowrap">{actions(e)}</td>}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
