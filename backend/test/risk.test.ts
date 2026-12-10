import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { TokenData, TokenInfo } from '../src/cg-data.ts'
import { buildTokenRisk } from '../src/risk.ts'

const token = (over: Partial<TokenData> = {}): TokenData => ({
  mint: 'M',
  symbol: 'XYZ',
  name: 'Xyz',
  decimals: 6,
  imageUrl: null,
  priceUsd: 0.01,
  totalSupply: 1e9,
  totalReserveUsd: 250_000,
  topPools: [{ address: 'P1', dex: 'pumpswap', reserveUsd: 250_000, name: 'XYZ / SOL' }],
  ...over,
})
const info = (over: Partial<TokenInfo> = {}): TokenInfo => ({
  devAddress: 'Dev',
  devHoldingPct: 2,
  mintAuthorityLive: false,
  freezeAuthorityLive: false,
  top10Pct: 30,
  holderCount: 5000,
  gtScore: 70,
  ...over,
})

describe('buildTokenRisk', () => {
  it('rates a clean token low with full coverage', () => {
    const r = buildTokenRisk(token(), info())
    assert.equal(r.riskLevel, 'low')
    assert.deepEqual(r.riskReasons, [])
    assert.deepEqual(r.coverage, { devSell: true, lpRemove: true, whaleDump: true })
  })
  it('rates live authorities and a big developer bag high, with reasons', () => {
    const r = buildTokenRisk(token(), info({ mintAuthorityLive: true, devHoldingPct: 35 }))
    assert.equal(r.riskLevel, 'high')
    assert.ok(r.riskReasons.some((x) => x.startsWith('Mint authority is still live')))
    assert.ok(r.riskReasons.some((x) => x.includes('35%')))
  })
  it('is honest about coverage gaps', () => {
    const r = buildTokenRisk(
      token({ topPools: [{ address: 'P', dex: 'raydium', reserveUsd: 1e6, name: '' }] }),
      info({ devAddress: null }),
    )
    assert.equal(r.coverage.devSell, false)
    assert.equal(r.coverage.lpRemove, false)
    assert.ok(r.riskReasons.some((x) => x.startsWith('Developer wallet unknown')))
    assert.ok(r.riskReasons.some((x) => x.startsWith('Liquidity-pull alerts are not available')))
  })
  it('flags a developer who already sold out', () => {
    const r = buildTokenRisk(token(), info({ devHoldingPct: 0 }))
    assert.ok(r.riskReasons.includes('Developer wallet has already sold out'))
  })
  it('does not count a sold-out developer against an established token with deep liquidity', () => {
    const r = buildTokenRisk(token({ totalReserveUsd: 1_300_000 }), info({ devHoldingPct: 0 }))
    assert.ok(!r.riskReasons.includes('Developer wallet has already sold out'))
    assert.equal(r.riskLevel, 'low')
    assert.equal(r.devHoldingPct, 0)
  })
  it('still flags a sold-out developer when liquidity is unknown', () => {
    const r = buildTokenRisk(token({ totalReserveUsd: null }), info({ devHoldingPct: 0 }))
    assert.ok(r.riskReasons.includes('Developer wallet has already sold out'))
  })
})
