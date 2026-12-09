// The detector: turns normalised onchain events into incidents using rules R1-R3
// (PRD §9). Pure apart from the per-token state it keeps for windows and balances,
// so the live watcher and the replay runner share exactly the same logic.
import { createHash } from 'node:crypto'
import { rules } from './config.ts'
import { CG_SOURCE } from './risk.ts'
import type { ChainEvent, Incident, LiquidityEvent, Severity, TradeEvent } from './types.ts'

export type HolderState = { address: string; rank: number; balance: number }

export type TokenState = {
  mint: string
  symbol: string
  devAddress: string | null
  devBalance: number | null // token units; null when unknown
  holders: Map<string, HolderState> // top holders, excluding labelled (LP/program) accounts
  poolReserveUsd: Map<string, number> // latest known reserve per pool
  recentSells: Map<string, { at: number; amount: number; usd: number }[]> // per holder, for R3
  whaleFiredAt: Map<string, number>
}

export function newTokenState(init: {
  mint: string
  symbol: string
  devAddress: string | null
  devBalance: number | null
  holders?: HolderState[]
  poolReserveUsd?: Record<string, number>
}): TokenState {
  return {
    mint: init.mint,
    symbol: init.symbol,
    devAddress: init.devAddress,
    devBalance: init.devBalance,
    holders: new Map((init.holders ?? []).map((h) => [h.address, h])),
    poolReserveUsd: new Map(Object.entries(init.poolReserveUsd ?? {})),
    recentSells: new Map(),
    whaleFiredAt: new Map(),
  }
}

export type DetectOpts = { replay?: boolean; runId?: string }

export function detect(state: TokenState, ev: ChainEvent, opts: DetectOpts = {}): Incident[] {
  return ev.kind === 'trade' ? detectTrade(state, ev, opts) : detectLiquidity(state, ev, opts)
}

function detectTrade(s: TokenState, t: TradeEvent, opts: DetectOpts): Incident[] {
  if (t.side !== 'sell') return []
  const out: Incident[] = []

  // R1 DEV_SELL
  if (s.devAddress && t.from === s.devAddress) {
    const before = s.devBalance
    const pct = before && before > 0 ? Math.min(100, (t.baseAmount / before) * 100) : undefined
    const r = rules.devSell
    let severity: Severity | null = null
    if (pct !== undefined && pct >= r.criticalPct) severity = 'critical'
    else if ((pct !== undefined && pct >= r.warnPct) || t.usd >= r.warnUsd) severity = 'warn'
    if (before !== null) s.devBalance = Math.max(0, before - t.baseAmount)
    if (severity) {
      const what = pct !== undefined ? `sold ${fmtPct(pct)} of its holdings` : `sold ${fmtUsd(t.usd)}`
      out.push(
        makeIncident(s, t, opts, {
          rule: 'DEV_SELL',
          severity,
          title: `${s.symbol}: developer wallet ${what}`,
          body: `The developer wallet ${short(t.from)} sold ${fmtUsd(t.usd)} of ${s.symbol}. Tap to see the transaction and exit.`,
          amountUsd: t.usd,
          pct,
        }),
      )
    }
    return out // the developer is not also treated as a whale
  }

  // R3 WHALE_DUMP
  const holder = s.holders.get(t.from)
  if (holder && holder.rank <= rules.whaleDump.topN && holder.balance > 0) {
    const w = rules.whaleDump
    const list = (s.recentSells.get(t.from) ?? []).filter((x) => t.at - x.at <= w.windowMs)
    list.push({ at: t.at, amount: t.baseAmount, usd: t.usd })
    s.recentSells.set(t.from, list)
    const sold = list.reduce((a, x) => a + x.amount, 0)
    const soldUsd = list.reduce((a, x) => a + x.usd, 0)
    const pct = Math.min(100, (sold / holder.balance) * 100)
    const lastFired = s.whaleFiredAt.get(t.from)
    const recentlyFired = lastFired !== undefined && t.at - lastFired <= w.windowMs
    if (pct >= w.pct && soldUsd >= w.minUsd && !recentlyFired) {
      s.whaleFiredAt.set(t.from, t.at)
      const minutes = Math.max(1, Math.round((t.at - list[0].at) / 60_000))
      out.push(
        makeIncident(s, t, opts, {
          rule: 'WHALE_DUMP',
          severity: pct >= 90 ? 'critical' : 'warn',
          title: `${s.symbol}: top-${holder.rank} holder dumped ${fmtPct(pct)} of their bag`,
          body: `Holder ${short(t.from)} sold ${fmtUsd(soldUsd)} of ${s.symbol} in ${minutes} min. Tap to see the transaction and exit.`,
          amountUsd: soldUsd,
          pct,
        }),
      )
    }
  }
  return out
}

function detectLiquidity(s: TokenState, l: LiquidityEvent, opts: DetectOpts): Incident[] {
  const known = s.poolReserveUsd.get(l.pool)
  if (l.side === 'add') {
    if (known !== undefined) s.poolReserveUsd.set(l.pool, known + l.usd)
    return []
  }
  const r = rules.lpRemove
  if (known !== undefined) s.poolReserveUsd.set(l.pool, Math.max(0, known - l.usd))
  if (l.usd < r.minUsd) return []
  const before = known !== undefined ? Math.max(known, l.usd) : undefined
  const pct = before ? Math.min(100, (l.usd / before) * 100) : undefined
  let severity: Severity | null = null
  if (pct !== undefined) severity = pct >= r.criticalPct ? 'critical' : pct >= r.warnPct ? 'warn' : null
  else if (l.usd >= 10_000) severity = 'warn' // reserve unknown: only large absolute pulls
  if (!severity) return []
  const byDev = s.devAddress !== null && l.from === s.devAddress
  const who = byDev ? 'the developer wallet' : `wallet ${short(l.from)}`
  const headline = pct !== undefined ? `${fmtPct(pct)} of liquidity pulled` : `${fmtUsd(l.usd)} of liquidity pulled`
  return [
    makeIncident(s, l, opts, {
      rule: 'LP_REMOVE',
      severity,
      title: `${s.symbol}: ${headline}${byDev ? ' by the developer' : ''}`,
      body: `${fmtUsd(l.usd)} was removed from the ${s.symbol} pool by ${who}. Tap to see the transaction and exit.`,
      amountUsd: l.usd,
      pct,
    }),
  ]
}

function makeIncident(
  s: TokenState,
  ev: ChainEvent,
  opts: DetectOpts,
  f: { rule: Incident['rule']; severity: Severity; title: string; body: string; amountUsd?: number; pct?: number },
): Incident {
  const replay = !!opts.replay
  return {
    id: createHash('sha256')
      .update(`${ev.tx}|${f.rule}|${opts.runId ?? ''}`)
      .digest('hex')
      .slice(0, 20),
    mint: s.mint,
    symbol: s.symbol,
    pool: ev.pool,
    rule: f.rule,
    severity: f.severity,
    title: `${replay ? 'Replay · ' : ''}⚠ ${f.title}`,
    body: f.body,
    ...(f.amountUsd !== undefined ? { amountUsd: round2(f.amountUsd) } : {}),
    ...(f.pct !== undefined ? { pct: round2(f.pct) } : {}),
    txSignature: ev.tx,
    at: new Date(ev.at).toISOString(),
    replay,
    source: CG_SOURCE,
  }
}

const round2 = (x: number) => Math.round(x * 100) / 100
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`
export const fmtPct = (p: number) => `${p >= 10 ? Math.round(p) : Math.round(p * 10) / 10}%`
export const fmtUsd = (u: number) =>
  u >= 1_000_000
    ? `$${(u / 1_000_000).toFixed(1)}M`
    : u >= 1000
      ? `$${(u / 1000).toFixed(u >= 10_000 ? 0 : 1)}k`
      : `$${Math.round(u)}`
