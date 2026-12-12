import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createDispatcher } from '../src/alerts.ts'
import type { Holding } from '../src/cg-data.ts'
import { openDb } from '../src/db.ts'
import { sellEstimateLine, usd } from '../src/estimate.ts'
import * as store from '../src/store.ts'
import type { Incident } from '../src/types.ts'

const holding = (over: Partial<Holding> = {}): Holding => ({
  mint: 'MintA',
  symbol: 'A',
  name: 'A',
  balance: 1000,
  balanceRaw: '1000000000',
  priceUsd: 0.0124,
  valueUsd: 12.4,
  ...over,
})
const deps = (h: Holding[], quote: number | Error) => ({
  holdings: async () => h,
  quoteUsd: async () => {
    if (quote instanceof Error) throw quote
    return quote
  },
})

describe('sellEstimateLine', () => {
  it('says what the holding is worth and what selling gets', async () => {
    const line = await sellEstimateLine('Me', 'MintA', deps([holding()], 11.9))
    assert.equal(line, 'Your $12.40 sells for about $11.90 now.')
  })
  it('says so when selling gets almost nothing', async () => {
    const line = await sellEstimateLine('Me', 'MintA', deps([holding()], 0.001))
    assert.equal(line, 'Your $12.40 sells for almost nothing now.')
    const tiny = await sellEstimateLine('Me', 'MintA', deps([holding({ valueUsd: 0.001 })], 0.5))
    assert.equal(tiny, 'Selling now gets about $0.50.')
  })
  it('has no line when the wallet does not hold the token', async () => {
    assert.equal(await sellEstimateLine('Me', 'MintA', deps([holding({ mint: 'Other' })], 5)), null)
    assert.equal(await sellEstimateLine('Me', 'MintA', deps([holding({ balanceRaw: '0' })], 5)), null)
  })
  it('has no line when the quote fails or is too slow', async () => {
    assert.equal(await sellEstimateLine('Me', 'MintA', deps([holding()], new Error('no route'))), null)
    const slow = { holdings: async () => [holding()], quoteUsd: () => new Promise<number>(() => {}) }
    assert.equal(await sellEstimateLine('Me', 'MintA', slow, 50), null)
  })
  it('formats money plainly', () => {
    assert.equal(usd(0.004), 'under $0.01')
    assert.equal(usd(1234.5), '$1,235')
  })
})

describe('dispatcher with estimates', () => {
  const inc: Incident = {
    id: 'i1',
    mint: 'MintA',
    symbol: 'A',
    pool: 'P',
    rule: 'DEV_SELL',
    severity: 'critical',
    title: 'A: developer sold 40%',
    body: 'The developer wallet sold.',
    txSignature: 'sig',
    at: '2026-12-11T10:00:00Z',
    replay: false,
    source: 's',
  }
  it('adds each wallet its own line and keeps the stored incident plain', async () => {
    const db = openDb(':memory:')
    store.setWatches(db, 'Holder', ['MintA'])
    store.setWatches(db, 'Watcher', ['MintA'])
    store.upsertDevice(db, 'Holder', 'dev-h', 'android')
    store.upsertDevice(db, 'Watcher', 'dev-w', 'android')
    const sent: Record<string, string> = {}
    const dispatch = createDispatcher(
      db,
      async (m) => {
        sent[m.token] = m.body
        return 'id'
      },
      { info() {}, warn() {} } as unknown as Console,
      async (address) => (address === 'Holder' ? 'Your $12.40 sells for about $11.90 now.' : null),
    )
    const r = await dispatch(inc)
    assert.equal(r.pushed, 2)
    assert.equal(
      sent['dev-h'],
      'Your $12.40 sells for about $11.90 now. The developer wallet sold. Tap to see it and exit.',
    )
    assert.equal(sent['dev-w'], 'The developer wallet sold. Tap to see it and exit.')
    assert.equal(store.incidentsForMint(db, 'MintA', 'Holder')[0].body, 'The developer wallet sold.')
  })
})
