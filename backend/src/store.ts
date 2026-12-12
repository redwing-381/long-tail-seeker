// Data access over SQLite. Every function takes the db so tests can use :memory:.
import { randomBytes } from 'node:crypto'
import type { DB } from './db.ts'
import type { ExitQuote } from './exit.ts'
import type { ExitRecord, Incident, TokenRisk } from './types.ts'

const now = () => Date.now()

// ---- nonces and sessions ----

// SIWS (EIP-4361) needs an alphanumeric nonce of at least 8 characters; wallets
// reject anything else, so use hex (24 chars, 96 bits).
export function issueNonce(db: DB): string {
  const nonce = randomBytes(12).toString('hex')
  db.prepare('insert into nonces (nonce, created_at) values (?, ?)').run(nonce, now())
  return nonce
}

// Consumes the nonce (one use only). Returns false if unknown or older than ttl.
export function consumeNonce(db: DB, nonce: string, ttlSeconds: number): boolean {
  const row = db.prepare('delete from nonces where nonce = ? returning created_at').get(nonce) as
    { created_at: number } | undefined
  return !!row && now() - row.created_at <= ttlSeconds * 1000
}

export function createSession(db: DB, address: string, days: number): { token: string; expiresAt: number } {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = now() + days * 86_400_000
  db.prepare('insert into sessions (token, address, created_at, expires_at) values (?, ?, ?, ?)').run(
    token,
    address,
    now(),
    expiresAt,
  )
  return { token, expiresAt }
}

export function sessionAddress(db: DB, token: string): string | null {
  const row = db.prepare('select address, expires_at from sessions where token = ?').get(token) as
    { address: string; expires_at: number } | undefined
  return row && row.expires_at > now() ? row.address : null
}

// ---- devices ----

export function upsertDevice(db: DB, address: string, pushToken: string, platform: string): void {
  db.prepare(
    `insert into devices (push_token, address, platform, updated_at) values (?, ?, ?, ?)
     on conflict(push_token) do update set address = excluded.address, platform = excluded.platform, updated_at = excluded.updated_at`,
  ).run(pushToken, address, platform, now())
}

export function deleteDevice(db: DB, pushToken: string): void {
  db.prepare('delete from devices where push_token = ?').run(pushToken)
}

export function deviceTokensFor(db: DB, addresses: string[]): string[] {
  if (addresses.length === 0) return []
  const rows = db
    .prepare(`select push_token from devices where address in (${addresses.map(() => '?').join(',')})`)
    .all(...addresses) as { push_token: string }[]
  return rows.map((r) => r.push_token)
}

// ---- watches and token profiles ----

export function setWatches(db: DB, address: string, mints: string[]): void {
  db.exec('begin')
  try {
    db.prepare('delete from watches where address = ?').run(address)
    const ins = db.prepare('insert or ignore into watches (address, mint, created_at) values (?, ?, ?)')
    for (const m of mints) ins.run(address, m, now())
    db.exec('commit')
  } catch (e) {
    db.exec('rollback')
    throw e
  }
}

export function watchedMints(db: DB, address: string): string[] {
  return (
    db.prepare('select mint from watches where address = ? order by created_at').all(address) as { mint: string }[]
  ).map((r) => r.mint)
}

export function allWatchedMints(db: DB): string[] {
  return (db.prepare('select distinct mint from watches').all() as { mint: string }[]).map((r) => r.mint)
}

export function watchersOf(db: DB, mint: string): string[] {
  return (db.prepare('select address from watches where mint = ?').all(mint) as { address: string }[]).map(
    (r) => r.address,
  )
}

// The tokens table is shared by every user, so a card never carries anyone's held value:
// it is stripped on save and on load (rows saved before this rule included one).
export function saveTokenRisk(db: DB, risk: TokenRisk): void {
  db.prepare(
    `insert into tokens (mint, risk_json, updated_at) values (?, ?, ?)
     on conflict(mint) do update set risk_json = excluded.risk_json, updated_at = excluded.updated_at`,
  ).run(risk.mint, JSON.stringify({ ...risk, valueUsd: null }), now())
}

export function loadTokenRisk(db: DB, mint: string): { risk: TokenRisk; updatedAt: number } | null {
  const row = db.prepare('select risk_json, updated_at from tokens where mint = ?').get(mint) as
    { risk_json: string; updated_at: number } | undefined
  return row
    ? { risk: { ...(JSON.parse(row.risk_json) as TokenRisk), valueUsd: null }, updatedAt: row.updated_at }
    : null
}

// Replaces the wallet's imported holdings (tokens sold since the last import drop out).
export function setHoldings(db: DB, address: string, held: { mint: string; valueUsd: number | null }[]): void {
  db.exec('begin')
  try {
    db.prepare('delete from holdings where address = ?').run(address)
    const ins = db.prepare('insert or replace into holdings (address, mint, value_usd, updated_at) values (?, ?, ?, ?)')
    for (const h of held) ins.run(address, h.mint, h.valueUsd, now())
    db.exec('commit')
  } catch (e) {
    db.exec('rollback')
    throw e
  }
}

export function holdingValue(db: DB, address: string, mint: string): number | null {
  const row = db.prepare('select value_usd from holdings where address = ? and mint = ?').get(address, mint) as
    { value_usd: number | null } | undefined
  return row?.value_usd ?? null
}

// ---- incidents ----

type IncidentRow = {
  id: string
  mint: string
  symbol: string
  pool: string | null
  rule: Incident['rule']
  severity: Incident['severity']
  title: string
  body: string
  amount_usd: number | null
  pct: number | null
  tx_signature: string
  at: number
  replay: number
  source: string
}

function rowToIncident(r: IncidentRow): Incident {
  return {
    id: r.id,
    mint: r.mint,
    symbol: r.symbol,
    pool: r.pool,
    rule: r.rule,
    severity: r.severity,
    title: r.title,
    body: r.body,
    ...(r.amount_usd === null ? {} : { amountUsd: r.amount_usd }),
    ...(r.pct === null ? {} : { pct: r.pct }),
    txSignature: r.tx_signature,
    at: new Date(r.at).toISOString(),
    replay: r.replay === 1,
    source: r.source,
  }
}

// Inserts the incident; returns false if the same tx + rule was already recorded (dedupe).
export function insertIncident(db: DB, inc: Incident, opts: { runId?: string; owner?: string } = {}): boolean {
  const res = db
    .prepare(
      `insert or ignore into incidents
       (id, mint, symbol, pool, rule, severity, title, body, amount_usd, pct, tx_signature, at, replay, run_id, owner, source)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      inc.id,
      inc.mint,
      inc.symbol,
      inc.pool,
      inc.rule,
      inc.severity,
      inc.title,
      inc.body,
      inc.amountUsd ?? null,
      inc.pct ?? null,
      inc.txSignature,
      Date.parse(inc.at),
      inc.replay ? 1 : 0,
      opts.runId ?? '',
      opts.owner ?? null,
      inc.source,
    )
  return res.changes > 0
}

// A token's timeline: live incidents, plus the caller's own replays. Repeated replay
// runs of the same event collapse to the newest one (SQLite takes the bare columns
// from the max(rowid) row).
export function incidentsForMint(db: DB, mint: string, owner: string, limit = 50): Incident[] {
  const rows = db
    .prepare(
      `select *, max(rowid) from incidents
       where mint = ? and (replay = 0 or owner = ?)
       group by tx_signature, rule, replay
       order by at desc limit ?`,
    )
    .all(mint, owner, limit) as IncidentRow[]
  return rows.map(rowToIncident)
}

// A user's feed: live incidents on tokens they watch, plus their own replay runs.
// Cursor is the rowid of the last item seen (newest first).
export function alertsFor(
  db: DB,
  address: string,
  cursor: number | null,
  limit = 30,
): { alerts: Incident[]; next: string | null } {
  const rows = db
    .prepare(
      `select rowid as rid, * from incidents
       where ((replay = 0 and mint in (select mint from watches where address = ?)) or owner = ?)
         and (? is null or rowid < ?)
       order by rowid desc limit ?`,
    )
    .all(address, address, cursor, cursor, limit) as (IncidentRow & { rid: number })[]
  return {
    alerts: rows.map(rowToIncident),
    next: rows.length === limit ? String(rows[rows.length - 1].rid) : null,
  }
}

export function insertExit(db: DB, address: string, e: ExitRecord): void {
  db.prepare(
    `insert or ignore into exits (signature, address, mint, symbol, name, image_url, in_amount, in_decimals,
       out_mint, out_amount, in_usd, out_usd, at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    e.signature,
    address,
    e.mint,
    e.symbol,
    e.name,
    e.imageUrl,
    e.inAmount,
    e.inDecimals,
    e.outMint,
    e.outAmount,
    e.inUsd,
    e.outUsd,
    e.at,
  )
}

export function exitsFor(db: DB, address: string, limit = 100): ExitRecord[] {
  const rows = db
    .prepare('select * from exits where address = ? order by at desc limit ?')
    .all(address, limit) as Record<string, unknown>[]
  return rows.map((r) => ({
    signature: String(r.signature),
    mint: String(r.mint),
    symbol: String(r.symbol),
    name: String(r.name),
    imageUrl: (r.image_url as string | null) ?? null,
    inAmount: String(r.in_amount),
    inDecimals: (r.in_decimals as number | null) ?? null,
    outMint: String(r.out_mint),
    outAmount: String(r.out_amount),
    inUsd: (r.in_usd as number | null) ?? null,
    outUsd: (r.out_usd as number | null) ?? null,
    at: Number(r.at),
  }))
}

// A quote handed to a wallet (see the exit_orders table).
export type ExitOrder = {
  address: string
  mint: string
  outMint: string
  inDecimals: number | null
  quote: ExitQuote
  at: number
}

const ORDER_TTL_MS = 60 * 60_000

export function saveExitOrder(db: DB, o: ExitOrder): void {
  db.prepare('delete from exit_orders where at < ?').run(now() - ORDER_TTL_MS)
  db.prepare(
    `insert or replace into exit_orders (request_id, address, mint, out_mint, in_decimals, quote_json, at)
     values (?, ?, ?, ?, ?, ?, ?)`,
  ).run(o.quote.requestId, o.address, o.mint, o.outMint, o.inDecimals, JSON.stringify(o.quote), o.at)
}

export function loadExitOrder(db: DB, requestId: string): ExitOrder | null {
  const r = db
    .prepare('select * from exit_orders where request_id = ? and at >= ?')
    .get(requestId, now() - ORDER_TTL_MS) as Record<string, unknown> | undefined
  if (!r) return null
  return {
    address: String(r.address),
    mint: String(r.mint),
    outMint: String(r.out_mint),
    inDecimals: (r.in_decimals as number | null) ?? null,
    quote: JSON.parse(String(r.quote_json)) as ExitQuote,
    at: Number(r.at),
  }
}
