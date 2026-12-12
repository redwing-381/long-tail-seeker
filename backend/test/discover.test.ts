import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { openDb } from '../src/db.ts'
import { clearDiscoverCache, picksFromSearch, popularTokens, searchTokens } from '../src/discover.ts'
import { setWatches } from '../src/store.ts'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const FAKE_BONK = 'BonkUgFakeFakeFakeFakeFakeFakeFakeFakeFake1'
const SOL = 'So11111111111111111111111111111111111111112'

const token = (id: string, address: string, symbol: string, cgId: string | null) => ({
  id,
  attributes: { address, coingecko_coin_id: cgId, image_url: null, name: symbol, symbol },
})
const pool = (base: string, quote: string, reserve: string, basePrice = '0.000002') => ({
  attributes: { base_token_price_usd: basePrice, quote_token_price_usd: '130', reserve_in_usd: reserve },
  relationships: { base_token: { data: { id: base } }, quote_token: { data: { id: quote } } },
})

describe('token search', () => {
  const res = {
    data: [
      pool('fake', 'sol', '1700000', '0.0000065'),
      pool('bonk', 'sol', '600000'),
      pool('bonk', 'sol', '40000', '0.0000019'),
    ],
    included: [
      token('fake', FAKE_BONK, 'Bonk', null),
      token('bonk', BONK, 'Bonk', 'bonk'),
      token('sol', SOL, 'SOL', 'solana'),
    ],
  }

  it('ranks the token listed on CoinGecko above a copycat with more liquidity', () => {
    const picks = picksFromSearch(res, 'bonk')
    assert.deepEqual(
      picks.map((p) => [p.mint, p.listed]),
      [
        [BONK, true],
        [FAKE_BONK, false],
      ],
    )
  })

  it('sums liquidity across pools and prices from the deepest one, and never offers SOL', () => {
    const [bonk] = picksFromSearch(res, 'bonk')
    assert.equal(bonk.liquidityUsd, 640000)
    assert.equal(bonk.priceUsd, 0.000002)
    assert.ok(!picksFromSearch(res, 'sol').some((p) => p.mint === SOL))
  })

  it('treats "$WIF" as an exact match for "wif"', () => {
    const wif = {
      data: [pool('a', 'sol', '10'), pool('b', 'sol', '5')],
      included: [
        token('a', 'WifCopy11111111111111111111111111', 'WIFE', 'wife'),
        token('b', 'WifReal11111111111111111111111111', '$WIF', 'dogwifcoin'),
      ],
    }
    assert.equal(picksFromSearch(wif, 'wif')[0].symbol, '$WIF')
  })
})

describe('popular tokens and search, through CoinGecko', () => {
  it('maps meme coins to mints, marks watched ones, and caches', async () => {
    process.env.COINGECKO_API_KEY ??= 'test-key'
    clearDiscoverCache()
    const realFetch = globalThis.fetch
    const calls: string[] = []
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = new URL(String(input instanceof Request ? input.url : input))
      calls.push(url.pathname)
      if (url.pathname.endsWith('/coins/markets'))
        return Response.json([
          {
            current_price: 0.0000019,
            id: 'bonk',
            image: 'https://img/bonk.png',
            market_cap: 166e6,
            name: 'Bonk',
            symbol: 'bonk',
          },
          { current_price: 1, id: 'no-solana-address', image: null, market_cap: 1, name: 'Other', symbol: 'oth' },
        ])
      if (url.pathname.endsWith('/coins/list'))
        return Response.json([
          { id: 'bonk', platforms: { solana: BONK } },
          { id: 'no-solana-address', platforms: {} },
        ])
      if (url.pathname.endsWith('/onchain/search/pools')) return Response.json(res())
      return new Response('{}', { status: 404 })
    }) as typeof fetch
    const res = () => ({
      data: [pool('bonk', 'sol', '600000')],
      included: [token('bonk', BONK, 'Bonk', 'bonk'), token('sol', SOL, 'SOL', 'solana')],
    })
    try {
      const db = openDb(':memory:')
      setWatches(db, 'wallet1', [BONK])
      const popular = await popularTokens(db, 'wallet1')
      assert.deepEqual(popular, [
        {
          imageUrl: 'https://img/bonk.png',
          listed: true,
          liquidityUsd: null,
          marketCapUsd: 166e6,
          mint: BONK,
          name: 'Bonk',
          priceUsd: 0.0000019,
          symbol: 'BONK',
          watched: true,
        },
      ])
      assert.equal((await popularTokens(db, 'wallet2'))[0].watched, false)
      const found = await searchTokens(db, 'wallet1', '  Bonk ')
      assert.equal(found[0].mint, BONK)
      await searchTokens(db, 'wallet1', 'bonk')
      assert.deepEqual(calls.sort(), ['/api/v3/coins/list', '/api/v3/coins/markets', '/api/v3/onchain/search/pools'])
    } finally {
      globalThis.fetch = realFetch
      clearDiscoverCache()
    }
  })
})
