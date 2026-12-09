// The live watcher. For every watched token it follows the main pools:
// - trades from the CoinGecko OnchainTrade WebSocket (R1 dev sells, R3 whale dumps)
// - liquidity removals polled from liquidity_events (R2), on DEXes that support it
// - pool reserves refreshed periodically so R2 can size a pull
// and hands every event to the shared detector.
import type { Dispatch } from './alerts.ts'
import { poolReserveUsd, liquidityEvents, type PoolSummary } from './cg-data.ts'
import { streamUrl } from './coingecko.ts'
import { DEXES_WITH_LIQUIDITY_EVENTS, config, rules } from './config.ts'
import type { DB } from './db.ts'
import { detect, type TokenState } from './detector.ts'
import { allWatchedMints } from './store.ts'
import { buildTokenState } from './token-state.ts'
import type { LiquidityEvent, TradeEvent } from './types.ts'

type Watched = { state: TokenState; pools: PoolSummary[] }
type PoolTrack = { mint: string; dex: string; seenTx: Set<string>; primed: boolean; reserveAt: number }

const IDENTIFIER = JSON.stringify({ channel: 'OnchainTrade' })

export class Watcher {
  private tokens = new Map<string, Watched>()
  private pools = new Map<string, PoolTrack>()
  private ws: WebSocket | null = null
  private wsReady = false
  private subscribed = new Set<string>()
  private backoffMs = 1000
  private timers: NodeJS.Timeout[] = []
  private syncing: Promise<void> | null = null
  private stopped = false
  readonly db: DB
  readonly dispatch: Dispatch
  readonly log: Pick<Console, 'info' | 'warn'>

  constructor(db: DB, dispatch: Dispatch, log: Pick<Console, 'info' | 'warn'> = console) {
    this.db = db
    this.dispatch = dispatch
    this.log = log
  }

  start() {
    this.connect()
    void this.sync()
    this.timers.push(setInterval(() => void this.sync(), 60_000))
    this.timers.push(setInterval(() => void this.pollLiquidity(), config.liquidityPollSeconds * 1000))
    this.timers.push(setInterval(() => void this.refreshReserves(), config.poolRefreshSeconds * 1000))
  }

  stop() {
    this.stopped = true
    for (const t of this.timers) clearInterval(t)
    this.ws?.close()
  }

  status() {
    return {
      tokens: this.tokens.size,
      pools: this.pools.size,
      wsConnected: this.wsReady,
      subscribedPools: this.subscribed.size,
    }
  }

  // Reconciles watched tokens with the database. Safe to call often.
  sync(): Promise<void> {
    this.syncing ??= this.doSync().finally(() => (this.syncing = null))
    return this.syncing
  }

  private async doSync() {
    const wanted = new Set(allWatchedMints(this.db))
    for (const mint of [...this.tokens.keys()]) if (!wanted.has(mint)) this.tokens.delete(mint)
    for (const mint of wanted) {
      if (this.tokens.has(mint)) continue
      try {
        this.tokens.set(mint, await buildTokenState(mint))
      } catch (e) {
        this.log.warn(`[watcher] could not load ${mint}: ${e instanceof Error ? e.message.slice(0, 120) : e}`)
      }
    }
    const nextPools = new Map<string, PoolTrack>()
    for (const [mint, w] of this.tokens) {
      for (const p of w.pools)
        nextPools.set(
          p.address,
          this.pools.get(p.address) ?? { mint, dex: p.dex, seenTx: new Set(), primed: false, reserveAt: Date.now() },
        )
    }
    this.pools = nextPools
    this.updateSubscriptions()
  }

  // ---- WebSocket trades ----

  private connect() {
    if (this.stopped) return
    const ws = new WebSocket(streamUrl())
    this.ws = ws
    ws.onopen = () => ws.send(JSON.stringify({ command: 'subscribe', identifier: IDENTIFIER }))
    ws.onmessage = (ev) => this.onMessage(String(ev.data))
    ws.onerror = () => this.log.warn('[watcher] websocket error')
    ws.onclose = () => {
      this.wsReady = false
      this.subscribed.clear()
      if (this.stopped) return
      const delay = this.backoffMs
      this.backoffMs = Math.min(this.backoffMs * 2, 60_000)
      this.log.warn(`[watcher] websocket closed, reconnecting in ${delay / 1000}s`)
      setTimeout(() => this.connect(), delay)
    }
  }

  private onMessage(raw: string) {
    let msg: Record<string, unknown>
    try {
      msg = JSON.parse(raw)
    } catch {
      return
    }
    if (msg.type === 'confirm_subscription') {
      this.wsReady = true
      this.backoffMs = 1000
      this.log.info('[watcher] trade stream connected')
      this.updateSubscriptions()
      return
    }
    if (msg.c !== 'G2') return
    const pool = String(msg.pa)
    const track = this.pools.get(pool)
    const w = track && this.tokens.get(track.mint)
    if (!w) return
    const trade: TradeEvent = {
      kind: 'trade',
      pool,
      tx: String(msg.tx),
      from: String(msg.txf ?? ''),
      side: msg.ty === 's' ? 'sell' : 'buy',
      baseAmount: Number(msg.to ?? 0),
      usd: Number(msg.vo ?? 0),
      at: Number(msg.t ?? Date.now()),
    }
    if (!trade.from) return
    for (const inc of detect(w.state, trade)) void this.dispatch(inc)
  }

  private updateSubscriptions() {
    if (!this.ws || !this.wsReady) return
    const want = new Set(this.pools.keys())
    const add = [...want].filter((p) => !this.subscribed.has(p))
    const drop = [...this.subscribed].filter((p) => !want.has(p))
    const send = (pools: string[], action: 'set_pools' | 'unset_pools') => {
      // 100 pools per channel per socket; batch to stay well under it.
      for (let i = 0; i < pools.length; i += 50) {
        const batch = pools.slice(i, i + 50)
        this.ws?.send(
          JSON.stringify({
            command: 'message',
            identifier: IDENTIFIER,
            data: JSON.stringify({ 'network_id:pool_addresses': batch.map((p) => `solana:${p}`), action }),
          }),
        )
      }
    }
    if (add.length) send(add, 'set_pools')
    if (drop.length) send(drop, 'unset_pools')
    for (const p of add) this.subscribed.add(p)
    for (const p of drop) this.subscribed.delete(p)
  }

  // ---- liquidity events and reserves ----

  private async pollLiquidity() {
    for (const [pool, track] of this.pools) {
      if (!DEXES_WITH_LIQUIDITY_EVENTS.has(track.dex)) continue
      const w = this.tokens.get(track.mint)
      if (!w) continue
      try {
        const { events } = await liquidityEvents(pool, { kind: 'remove', minUsd: rules.lpRemove.minUsd, perPage: 20 })
        const fresh = events.filter((e) => !track.seenTx.has(e.tx)).sort((a, b) => a.at - b.at)
        for (const e of events) track.seenTx.add(e.tx)
        if (!track.primed) {
          track.primed = true // history before we started watching is not news
          continue
        }
        for (const e of fresh) {
          // If our reserve snapshot was taken after the pull, add the pull back to get the size before it.
          const snap = w.state.poolReserveUsd.get(pool)
          if (snap !== undefined && track.reserveAt > e.at) w.state.poolReserveUsd.set(pool, snap + e.usd)
          const ev: LiquidityEvent = {
            kind: 'liquidity',
            pool,
            tx: e.tx,
            from: e.from,
            side: 'remove',
            usd: e.usd,
            at: e.at,
          }
          for (const inc of detect(w.state, ev)) void this.dispatch(inc)
        }
      } catch (e) {
        this.log.warn(
          `[watcher] liquidity poll ${pool.slice(0, 6)}…: ${e instanceof Error ? e.message.slice(0, 120) : e}`,
        )
      }
    }
  }

  private async refreshReserves() {
    for (const [pool, track] of this.pools) {
      const w = this.tokens.get(track.mint)
      if (!w) continue
      try {
        const reserve = await poolReserveUsd(pool)
        if (reserve !== null) {
          w.state.poolReserveUsd.set(pool, reserve)
          track.reserveAt = Date.now()
        }
      } catch {
        /* keep the last snapshot */
      }
    }
  }
}
