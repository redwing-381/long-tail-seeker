// Demo replay (PRD flow F4): feeds a real historical rug's trades and liquidity
// events from CoinGecko through the same detector, sped up, and pushes the
// resulting alerts to the user who asked. Everything is labelled "Replay".
import { randomBytes } from 'node:crypto'
import type { Dispatch } from './alerts.ts'
import { liquidityEvents, poolReserveUsd, tradesInRange } from './cg-data.ts'
import { detect } from './detector.ts'
import { buildTokenState } from './token-state.ts'
import type { ChainEvent, Incident } from './types.ts'
import { SCENARIOS, type Scenario } from './scenarios.ts'

export type ReplayRun = {
  id: string
  scenarioId: string
  owner: string
  startedAt: string
  status: 'loading' | 'running' | 'done' | 'failed'
  events: number
  processed: number
  incidents: string[]
  error?: string
}

const runs = new Map<string, ReplayRun>()
const MAX_GAP_MS = 4000

export function getRun(id: string, owner: string): ReplayRun | null {
  const r = runs.get(id)
  return r && r.owner === owner ? r : null
}

export function listScenarios() {
  return SCENARIOS.map(({ id, title, summary, mint, pool, from, to }) => ({ id, title, summary, mint, pool, from, to }))
}

// Loads the scenario's events in time order, with the pool reserve just before the window.
export async function loadScenario(s: Scenario): Promise<{ events: ChainEvent[]; reserveBefore: number | null }> {
  const fromMs = Date.parse(s.from)
  const toMs = Date.parse(s.to)
  const trades = (await tradesInRange(s.pool, s.from, s.to)).filter((t) => t.side === 'sell')
  const liq: ChainEvent[] = []
  let cursor: string | undefined
  for (let page = 0; page < 10; page++) {
    const res = await liquidityEvents(s.pool, { minUsd: 50, perPage: 50, cursor })
    for (const e of res.events) {
      if (e.at >= fromMs && e.at <= toMs)
        liq.push({ kind: 'liquidity', pool: s.pool, tx: e.tx, from: e.from, side: e.kind, usd: e.usd, at: e.at })
    }
    const oldest = res.events.at(-1)?.at ?? 0
    if (!res.next || oldest < fromMs) break
    cursor = res.next
  }
  // Reserve before the window ≈ reserve now, with the window's liquidity changes undone.
  // (Trades also move reserves; this is an estimate and pct values say so in the app.)
  const now = await poolReserveUsd(s.pool)
  const reserveBefore =
    now === null
      ? null
      : liq.reduce((r, e) => (e.kind === 'liquidity' ? r + (e.side === 'remove' ? e.usd : -e.usd) : r), now)
  const events: ChainEvent[] = [
    ...trades.map((t): ChainEvent => ({
      kind: 'trade',
      pool: s.pool,
      tx: t.tx,
      from: t.from,
      side: t.side,
      baseAmount: t.baseAmount,
      usd: t.usd,
      at: t.at,
    })),
    ...liq,
  ].sort((a, b) => a.at - b.at)
  return { events, reserveBefore: reserveBefore === null ? null : Math.max(reserveBefore, 0) }
}

// Runs a scenario through the detector without pushing anything (for tests and picking scenarios).
export async function dryRun(s: Scenario): Promise<{ events: number; incidents: Incident[] }> {
  const { state } = await buildTokenState(s.mint)
  const { events, reserveBefore } = await loadScenario(s)
  prepareState(state, s, reserveBefore)
  const incidents = events.flatMap((ev) => detect(state, ev, { replay: true, runId: 'dry' }))
  return { events: events.length, incidents }
}

function prepareState(
  state: Awaited<ReturnType<typeof buildTokenState>>['state'],
  s: Scenario,
  reserveBefore: number | null,
) {
  state.devBalance = s.devBalanceAtStart ?? null // today's balance says nothing about the past
  state.poolReserveUsd.clear()
  if (reserveBefore !== null) state.poolReserveUsd.set(s.pool, reserveBefore)
}

export function startReplay(dispatch: Dispatch, scenarioId: string, owner: string, speed = 30): ReplayRun {
  const s = SCENARIOS.find((x) => x.id === scenarioId)
  if (!s) throw new Error('Unknown scenario')
  const run: ReplayRun = {
    id: randomBytes(8).toString('hex'),
    scenarioId,
    owner,
    startedAt: new Date().toISOString(),
    status: 'loading',
    events: 0,
    processed: 0,
    incidents: [],
  }
  runs.set(run.id, run)
  void (async () => {
    try {
      const { state } = await buildTokenState(s.mint)
      const { events, reserveBefore } = await loadScenario(s)
      prepareState(state, s, reserveBefore)
      run.events = events.length
      run.status = 'running'
      let prevAt = events[0]?.at ?? 0
      for (const ev of events) {
        await sleep(Math.min((ev.at - prevAt) / speed, MAX_GAP_MS))
        prevAt = ev.at
        for (const inc of detect(state, ev, { replay: true, runId: run.id })) {
          run.incidents.push(inc.id)
          await dispatch(inc, { runId: run.id, owner })
        }
        run.processed++
      }
      run.status = 'done'
    } catch (e) {
      run.status = 'failed'
      // The raw reason goes to the log; the app shows a plain sentence.
      console.warn(`[replay] ${run.id} failed: ${e instanceof Error ? e.message.slice(0, 200) : String(e)}`)
      run.error = 'The replay stopped early. Try again in a moment.'
    }
  })()
  return run
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)))
