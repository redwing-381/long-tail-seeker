// Display helpers. Missing data renders as an em dash, never as a made-up number.

export function fmtUsd(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  const abs = Math.abs(n)
  if (abs >= 1e9) return `$${(n / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `$${(n / 1e6).toFixed(2)}M`
  if (abs >= 1e4) return `$${(n / 1e3).toFixed(1)}k`
  if (abs >= 1) return `$${n.toFixed(2)}`
  if (abs === 0) return '$0'
  return `$${n.toPrecision(3)}`
}

export function fmtPct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return `${n.toFixed(digits)}%`
}

// Raw base units (string) to a readable amount.
export function fmtTokenAmount(raw: string, decimals: number, maxFraction = 4): string {
  if (!/^\d+$/.test(raw)) return '—'
  const value = Number(raw) / 10 ** decimals
  return value.toLocaleString('en-US', { maximumFractionDigits: value >= 1 ? maxFraction : 8 })
}

export function fmtDateTime(iso: string, opts: { utc?: boolean } = {}): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-US', {
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    month: 'short',
    timeZone: opts.utc ? 'UTC' : undefined,
  })
}

export function timeAgo(iso: string, now = Date.now()): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return '—'
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return fmtDateTime(iso)
}

export function solscanTx(signature: string): string {
  return `https://solscan.io/tx/${signature}`
}

// Alert titles are written for the push shade ("Replay · ⚠ …"). In the app the Replay pill
// and the rule icon already say that, so drop the prefix.
export function alertHeadline(title: string): string {
  return title.replace(/^(Replay · )?⚠\s*/, '')
}
