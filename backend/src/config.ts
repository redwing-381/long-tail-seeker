// Runtime configuration. Rule thresholds are Exit Alarm's own judgement (PRD §9)
// and are shown as such in the app.

function num(name: string, fallback: number): number {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

export const config = {
  port: num('PORT', 8787),
  dbPath: process.env.DB_PATH ?? './data/exit-alarm.db',
  siwsDomain: process.env.SIWS_DOMAIN ?? 'long-tail-seeker',
  sessionDays: num('SESSION_DAYS', 30),
  nonceTtlSeconds: 300,
  // Per-session request budget for authenticated routes (protects the CoinGecko quota).
  rateLimitPerMinute: num('RATE_LIMIT_PER_MINUTE', 60),
  // Watcher
  liquidityPollSeconds: num('LIQUIDITY_POLL_SECONDS', 15),
  poolRefreshSeconds: num('POOL_REFRESH_SECONDS', 60),
  maxPoolsPerToken: 2,
  watcherEnabled: process.env.WATCHER_ENABLED !== '0',
}

export const rules = {
  devSell: { warnPct: 10, warnUsd: 5000, criticalPct: 50 },
  lpRemove: { warnPct: 25, criticalPct: 60, minUsd: 100 },
  whaleDump: { pct: 50, windowMs: 10 * 60 * 1000, topN: 10, minUsd: 500 },
  staticWarnings: { devHoldingPct: 20, top10Pct: 50 },
}

export const DEXES_WITH_LIQUIDITY_EVENTS = new Set(['pumpswap', 'meteora-damm-v2'])
