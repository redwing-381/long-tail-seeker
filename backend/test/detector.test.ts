import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { detect, newTokenState } from '../src/detector.ts'
import type { LiquidityEvent, TradeEvent } from '../src/types.ts'

const DEV = 'DevWa11et1111111111111111111111111111111111'
const WHALE = 'Wha1e111111111111111111111111111111111111111'
const POOL = 'Poo1111111111111111111111111111111111111111'
const T0 = Date.parse('2026-12-08T15:00:00Z')

const sell = (from: string, baseAmount: number, usd: number, at = T0, tx = `tx-${Math.random()}`): TradeEvent => ({
  kind: 'trade',
  pool: POOL,
  tx,
  from,
  side: 'sell',
  baseAmount,
  usd,
  at,
})
const remove = (
  usd: number,
  from = 'Someone1111111111111111111111111111111111111',
  tx = `lq-${Math.random()}`,
): LiquidityEvent => ({
  kind: 'liquidity',
  pool: POOL,
  tx,
  from,
  side: 'remove',
  usd,
  at: T0,
})

const state = () =>
  newTokenState({
    mint: 'Mint',
    symbol: 'XYZ',
    devAddress: DEV,
    devBalance: 1_000_000,
    holders: [{ address: WHALE, rank: 2, balance: 500_000 }],
    poolReserveUsd: { [POOL]: 100_000 },
  })

describe('R1 DEV_SELL', () => {
  it('is critical when the developer sells at least half their holdings', () => {
    const [inc] = detect(state(), sell(DEV, 620_000, 41_000))
    assert.equal(inc.rule, 'DEV_SELL')
    assert.equal(inc.severity, 'critical')
    assert.equal(inc.pct, 62)
    assert.match(inc.title, /developer wallet sold 62% of its holdings/)
  })
  it('warns at 10% of holdings', () => {
    const [inc] = detect(state(), sell(DEV, 100_000, 800))
    assert.equal(inc.severity, 'warn')
  })
  it('warns on a large USD sell even when the balance is unknown', () => {
    const s = state()
    s.devBalance = null
    const [inc] = detect(s, sell(DEV, 10, 6_000))
    assert.equal(inc.severity, 'warn')
    assert.equal(inc.pct, undefined)
    assert.match(inc.title, /sold \$6\.0k/)
  })
  it('ignores small developer sells and buys', () => {
    assert.deepEqual(detect(state(), sell(DEV, 50_000, 300)), [])
    assert.deepEqual(detect(state(), { ...sell(DEV, 900_000, 90_000), side: 'buy' }), [])
  })
  it('tracks the remaining balance across sells', () => {
    const s = state()
    detect(s, sell(DEV, 500_000, 1))
    const [inc] = detect(s, sell(DEV, 250_000, 1))
    assert.equal(inc.pct, 50) // 250k of the remaining 500k
  })
})

describe('R3 WHALE_DUMP', () => {
  it('fires once when a top holder sells half their bag within 10 minutes', () => {
    const s = state()
    assert.deepEqual(detect(s, sell(WHALE, 150_000, 3_000, T0)), [])
    const [inc] = detect(s, sell(WHALE, 150_000, 3_000, T0 + 5 * 60_000))
    assert.equal(inc.rule, 'WHALE_DUMP')
    assert.equal(inc.pct, 60)
    assert.deepEqual(detect(s, sell(WHALE, 100_000, 2_000, T0 + 6 * 60_000)), [], 'no repeat inside the window')
  })
  it('does not add up sells further apart than the window', () => {
    const s = state()
    detect(s, sell(WHALE, 150_000, 3_000, T0))
    assert.deepEqual(detect(s, sell(WHALE, 150_000, 3_000, T0 + 11 * 60_000)), [])
  })
  it('ignores wallets that are not top holders', () => {
    assert.deepEqual(detect(state(), sell('Random11111111111111111111111111111111111111', 1e9, 1e6)), [])
  })
})

describe('R2 LP_REMOVE', () => {
  it('is critical when most of the reserve is removed, and names the developer', () => {
    const [inc] = detect(state(), remove(85_000, DEV))
    assert.equal(inc.rule, 'LP_REMOVE')
    assert.equal(inc.severity, 'critical')
    assert.equal(inc.pct, 85)
    assert.match(inc.title, /85% of liquidity pulled by the developer/)
  })
  it('warns at a quarter of the reserve and ignores small pulls', () => {
    assert.equal(detect(state(), remove(30_000))[0].severity, 'warn')
    assert.deepEqual(detect(state(), remove(5_000)), [])
  })
  it('ignores bot noise below the minimum', () => {
    const s = state()
    s.poolReserveUsd.set(POOL, 50)
    assert.deepEqual(detect(s, remove(1)), [])
  })
  it('only alerts on large pulls when the reserve is unknown', () => {
    const s = state()
    s.poolReserveUsd.clear()
    assert.deepEqual(detect(s, remove(5_000)), [])
    assert.equal(detect(s, remove(34_277))[0].pct, undefined)
  })
})

describe('incidents', () => {
  it('labels replay incidents and keeps ids stable per tx, rule and run', () => {
    const ev = sell(DEV, 620_000, 41_000, T0, 'sig1')
    const a = detect(state(), ev, { replay: true, runId: 'r1' })[0]
    const b = detect(state(), ev, { replay: true, runId: 'r1' })[0]
    const live = detect(state(), ev)[0]
    assert.equal(a.replay, true)
    assert.match(a.title, /^Replay · /)
    assert.equal(a.id, b.id)
    assert.notEqual(a.id, live.id)
    assert.equal(a.txSignature, 'sig1')
  })
})
