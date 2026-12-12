// Runtime configuration. Rule thresholds are Exit Alarm's own judgement (PRD §9)
// and are shown as such in the app.

function num(name: string, fallback: number): number {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

export const config = {
  port: num('PORT', 8787),
  // On Railway, a volume's mount path is set automatically; keep the database there.
  dbPath:
    process.env.DB_PATH ??
    (process.env.RAILWAY_VOLUME_MOUNT_PATH
      ? `${process.env.RAILWAY_VOLUME_MOUNT_PATH}/exit-alarm.db`
      : './data/exit-alarm.db'),
  // Hosts the app's MWA identity URI may use; a sign-in must name one of them. The first is the
  // default. Each challenge names the host the request came in on, so an app on an older domain
  // keeps signing in while a newer one moves (set SIWS_DOMAINS, comma-separated, on the host).
  siwsDomains: (
    process.env.SIWS_DOMAINS ??
    process.env.SIWS_DOMAIN ??
    'long-tail-seeker-production.up.railway.app,redwing-381.github.io'
  )
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean),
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
  // A developer holding 0% is a red flag on a fresh token (they dumped), but normal on an
  // established one whose supply is spread out. Above this much pool liquidity it isn't
  // counted (the "Developer holds 0%" fact still shows).
  staticWarnings: { devHoldingPct: 20, top10Pct: 50, soldOutMaxLiquidityUsd: 500_000 },
}

export const DEXES_WITH_LIQUIDITY_EVENTS = new Set(['pumpswap', 'meteora-damm-v2'])
