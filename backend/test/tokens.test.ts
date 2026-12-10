import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { openDb } from '../src/db.ts'
import * as store from '../src/store.ts'
import { watchList } from '../src/tokens.ts'
import type { TokenRisk } from '../src/types.ts'

const card = (over: Partial<TokenRisk> = {}): TokenRisk => ({
  mint: 'MintA',
  symbol: 'A',
  name: 'A',
  imageUrl: null,
  priceUsd: 1,
  valueUsd: 12.4,
  liquidityUsd: 1_000_000,
  pools: ['P'],
  riskLevel: 'medium',
  riskReasons: ['Developer wallet has already sold out'],
  coverage: { devSell: true, lpRemove: false, whaleDump: true },
  source: 's',
  ...over,
})

function setup(stale: boolean) {
  const db = openDb(':memory:')
  store.saveTokenRisk(db, card())
  store.setWatches(db, 'Me', ['MintA'])
  if (stale) db.prepare('update tokens set updated_at = 0').run()
  return db
}

describe('watchList', () => {
  it('returns a fresh card as stored, without fetching', async () => {
    const db = setup(false)
    let fetched = 0
    const list = await watchList(db, 'Me', async () => {
      fetched++
      return card()
    })
    assert.equal(fetched, 0)
    assert.equal(list[0].riskLevel, 'medium')
  })

  it('rebuilds a stale card, keeps the held value and saves it', async () => {
    const db = setup(true)
    const list = await watchList(db, 'Me', async () =>
      card({ priceUsd: 2, valueUsd: null, riskLevel: 'low', riskReasons: [] }),
    )
    assert.equal(list[0].riskLevel, 'low')
    assert.equal(list[0].priceUsd, 2)
    assert.equal(list[0].valueUsd, 12.4)
    assert.equal(store.loadTokenRisk(db, 'MintA')?.risk.riskLevel, 'low')
  })

  it('keeps the stored card when the refresh fails', async () => {
    const db = setup(true)
    const list = await watchList(db, 'Me', async () => {
      throw new Error('CoinGecko down')
    })
    assert.equal(list[0].riskLevel, 'medium')
  })
})
