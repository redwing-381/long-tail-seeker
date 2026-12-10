import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { openDb } from '../src/db.ts'
import * as store from '../src/store.ts'
import { addToken, forWallet, watchList } from '../src/tokens.ts'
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
  store.setHoldings(db, 'Me', [{ mint: 'MintA', valueUsd: 12.4 }])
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
    assert.equal(list[0].valueUsd, 12.4)
  })

  it("rebuilds a stale card and adds the wallet's own held value", async () => {
    const db = setup(true)
    const list = await watchList(db, 'Me', async () =>
      card({ priceUsd: 2, valueUsd: null, riskLevel: 'low', riskReasons: [] }),
    )
    assert.equal(list[0].riskLevel, 'low')
    assert.equal(list[0].priceUsd, 2)
    assert.equal(list[0].valueUsd, 12.4)
  })

  it('keeps the stored card when the refresh fails', async () => {
    const db = setup(true)
    const list = await watchList(db, 'Me', async () => {
      throw new Error('CoinGecko down')
    })
    assert.equal(list[0].riskLevel, 'medium')
  })
})

describe('held values stay per wallet', () => {
  it('never stores a held value in the shared card', () => {
    const db = openDb(':memory:')
    store.saveTokenRisk(db, card({ valueUsd: 99 }))
    assert.equal(store.loadTokenRisk(db, 'MintA')?.risk.valueUsd, null)
  })

  it('cleans held values out of cards saved before the rule', () => {
    const db = openDb(':memory:')
    db.prepare('insert into tokens (mint, risk_json, updated_at) values (?, ?, ?)').run(
      'MintA',
      JSON.stringify(card({ valueUsd: 99 })),
      Date.now(),
    )
    assert.equal(store.loadTokenRisk(db, 'MintA')?.risk.valueUsd, null)
  })

  it('shows each wallet only its own value', async () => {
    const db = openDb(':memory:')
    store.saveTokenRisk(db, card())
    store.setHoldings(db, 'Alice', [{ mint: 'MintA', valueUsd: 500 }])
    const shared = store.loadTokenRisk(db, 'MintA')!.risk
    assert.equal(forWallet(db, 'Alice', shared).valueUsd, 500)
    assert.equal(forWallet(db, 'Bob', shared).valueUsd, null)
    // Bob adds the token by hand: he sees it, but not Alice's position.
    const bob = await addToken(db, 'Bob', 'MintA')
    assert.equal(bob.valueUsd, null)
    store.setWatches(db, 'Alice', ['MintA'])
    assert.equal((await watchList(db, 'Bob'))[0].valueUsd, null)
    assert.equal((await watchList(db, 'Alice'))[0].valueUsd, 500)
  })

  it('a new import replaces the old holdings', () => {
    const db = openDb(':memory:')
    store.setHoldings(db, 'Alice', [{ mint: 'MintA', valueUsd: 500 }])
    store.setHoldings(db, 'Alice', [{ mint: 'MintB', valueUsd: 7 }])
    assert.equal(store.holdingValue(db, 'Alice', 'MintA'), null)
    assert.equal(store.holdingValue(db, 'Alice', 'MintB'), 7)
  })
})
