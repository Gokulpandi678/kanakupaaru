// Server only: reads from the DhanHQ v2 API. Nothing here places or changes an order.
import type { Holding, Portfolio, Position, Trade } from '@/lib/investments'

const API = 'https://api.dhan.co/v2'
const AUTH = 'https://auth.dhan.co/app'

export class DhanError extends Error {
  constructor(message: string, readonly code: string, readonly status: number) { super(message) }
  get expired() { return this.code === 'DH-901' || this.status === 401 }
}

async function call<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(15_000) })
  const body = await res.json().catch(() => null)
  if (!res.ok || body?.errorCode) {
    throw new DhanError(body?.errorMessage ?? body?.message ?? `Dhan answered ${res.status}`, body?.errorCode ?? '', res.status)
  }
  return body as T
}

const read = <T>(path: string, token: string) => call<T>(`${API}${path}`, { headers: { 'access-token': token, Accept: 'application/json' } })

/** Dhan reports "nothing here" as an error for some lists. */
async function list<T>(path: string, token: string): Promise<T[]> {
  try {
    const body = await read<T[]>(path, token)
    return Array.isArray(body) ? body : []
  } catch (error) {
    if (error instanceof DhanError && ['DH-1111', 'DH-907'].includes(error.code)) return []
    throw error
  }
}

/* ---------- login ---------- */

function app() {
  const { DHAN_CLIENT_ID: clientId, DHAN_API_KEY: key, DHAN_API_SECRET: secret } = process.env
  if (!clientId || !key || !secret) throw new Error('Set DHAN_CLIENT_ID, DHAN_API_KEY and DHAN_API_SECRET in .env, then restart the server.')
  return { clientId, headers: { app_id: key, app_secret: secret, Accept: 'application/json' } }
}

/** Where to send the browser so the user can sign in on Dhan's own page. */
export async function loginUrl() {
  const { clientId, headers } = app()
  const { consentAppId } = await call<{ consentAppId: string }>(`${AUTH}/generate-consent?client_id=${encodeURIComponent(clientId)}`, { method: 'POST', headers })
  return `https://auth.dhan.co/login/consentApp-login?consentAppId=${encodeURIComponent(consentAppId)}`
}

export async function exchange(tokenId: string) {
  const { headers } = app()
  return call<{ accessToken: string; expiryTime?: string }>(`${AUTH}/consumeApp-consent?tokenId=${encodeURIComponent(tokenId)}`, { method: 'POST', headers })
}

/** Throws unless the token works. */
export const checkToken = (token: string) => read('/profile', token)

/* ---------- portfolio ---------- */

const paise = (rupees: unknown) => Math.round((Number(rupees) || 0) * 100)

interface RawHolding { tradingSymbol: string; securityId: string; isin: string; totalQty: number; avgCostPrice: number; lastTradedPrice?: number }
interface RawPosition { tradingSymbol: string; securityId: string; exchangeSegment: string; productType: string; positionType: string; netQty: number; realizedProfit: number; unrealizedProfit: number }
interface RawFunds { availabelBalance: number; withdrawableBalance: number }

export async function portfolio(token: string): Promise<Portfolio> {
  const [holdings, positions, funds] = await Promise.allSettled([
    list<RawHolding>('/holdings', token),
    list<RawPosition>('/positions', token),
    read<RawFunds>('/fundlimit', token),
  ])
  // Holdings are the point of the screen; positions and funds may fail on their own
  if (holdings.status === 'rejected') throw holdings.reason

  return {
    holdings: holdings.value.map((h): Holding => ({
      symbol: h.tradingSymbol, isin: h.isin, securityId: h.securityId, quantity: h.totalQty,
      averagePaise: paise(h.avgCostPrice),
      lastPaise: h.lastTradedPrice ? paise(h.lastTradedPrice) : null,
    })),
    positions: positions.status === 'fulfilled' ? positions.value.map((p): Position => ({
      symbol: p.tradingSymbol, segment: p.exchangeSegment, product: p.productType, side: p.positionType,
      quantity: p.netQty, realisedPaise: paise(p.realizedProfit), unrealisedPaise: paise(p.unrealizedProfit),
    })) : null,
    funds: funds.status === 'fulfilled'
      ? { availablePaise: paise(funds.value.availabelBalance), withdrawablePaise: paise(funds.value.withdrawableBalance) }
      : null,
  }
}

/* ---------- past trades ---------- */

interface RawTrade {
  orderId: string; exchangeTradeId?: string; transactionType: 'BUY' | 'SELL'; exchangeSegment: string; productType: string
  customSymbol?: string; tradingSymbol?: string; securityId: string; isin?: string; tradedQuantity: number; tradedPrice: number
  exchangeTime?: string; createTime?: string
  brokerageCharges?: number; stt?: number; sebiTax?: number; serviceTax?: number; exchangeTransactionCharges?: number; stampDuty?: number
}

function toTrade(t: RawTrade): Trade | null {
  const time = [t.exchangeTime, t.createTime].find(v => v && /^\d{4}-\d\d-\d\d/.test(v))
  if (!time) return null
  const charges = [t.brokerageCharges, t.stt, t.sebiTax, t.serviceTax, t.exchangeTransactionCharges, t.stampDuty]
  return {
    trade_key: [t.orderId, t.exchangeTradeId ?? '', time, t.transactionType, t.tradedQuantity, t.tradedPrice].join('|'),
    traded_at: time.replace(' ', 'T'),
    symbol: t.customSymbol || t.tradingSymbol || t.securityId,
    isin: t.isin || null,
    segment: t.exchangeSegment,
    product: t.productType,
    side: t.transactionType,
    quantity: t.tradedQuantity,
    price_paise: Math.round(t.tradedPrice * 1_000_000) / 10_000,
    charges_paise: paise(charges.reduce<number>((sum, c) => sum + (c ?? 0), 0)),
  }
}

/** Every trade between two YYYY-MM-DD dates. Pages are read until one adds nothing new. */
export async function trades(token: string, from: string, to: string): Promise<Trade[]> {
  const found = new Map<string, Trade>()
  for (let page = 0; page < 500; page++) {
    const before = found.size
    for (const raw of await list<RawTrade>(`/trades/${from}/${to}/${page}`, token)) {
      const trade = toTrade(raw)
      if (trade) found.set(trade.trade_key, trade)
    }
    if (found.size === before) return [...found.values()]
    await new Promise(done => setTimeout(done, 100)) // stay well inside Dhan's rate limit
  }
  throw new Error('Too many trades in one period.')
}
