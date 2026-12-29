// Shapes and sums shared by the server routes and the Investments screen. Money is in paise.

export interface Holding { symbol: string; isin: string; securityId: string; quantity: number; averagePaise: number; lastPaise: number | null }
export interface Position { symbol: string; segment: string; product: string; side: string; quantity: number; realisedPaise: number; unrealisedPaise: number }
export interface Portfolio {
  holdings: Holding[]
  positions: Position[] | null // null: could not be read
  funds: { availablePaise: number; withdrawablePaise: number } | null
}
export interface Trade {
  trade_key: string; traded_at: string; symbol: string; isin: string | null; segment: string; product: string
  side: 'BUY' | 'SELL'; quantity: number; price_paise: number; charges_paise: number
}

/** Each holding with its value, and totals. A holding with no price counts at cost, so it shows no gain or loss. */
export function summarise(holdings: Holding[]) {
  const rows = holdings.map(h => {
    const invested = h.quantity * h.averagePaise
    const value = h.lastPaise === null ? invested : h.quantity * h.lastPaise
    return { ...h, invested, value, gain: value - invested }
  }).sort((a, b) => b.value - a.value)
  const invested = rows.reduce((sum, r) => sum + r.invested, 0)
  const value = rows.reduce((sum, r) => sum + r.value, 0)
  return { rows, invested, value, gain: value - invested, unpriced: rows.filter(r => r.lastPaise === null).length }
}

/** Splits from..to (YYYY-MM-DD) into stretches of at most 90 days. Empty if the dates make no sense. */
export function periods(from: string, to: string): [string, string][] {
  const day = 86_400_000
  const start = Date.parse(`${from}T00:00:00Z`), end = Date.parse(`${to}T00:00:00Z`)
  if (!(start <= end) || end - start > 3660 * day) return []
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  const out: [string, string][] = []
  for (let a = start; a <= end; a += 90 * day) out.push([iso(a), iso(Math.min(a + 89 * day, end))])
  return out
}
