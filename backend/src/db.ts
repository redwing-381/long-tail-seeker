// SQLite store (Node's built-in node:sqlite). One instance during the hackathon.
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const SCHEMA = `
create table if not exists nonces (
  nonce text primary key,
  created_at integer not null
);
create table if not exists sessions (
  token text primary key,
  address text not null,
  created_at integer not null,
  expires_at integer not null
);
create table if not exists devices (
  push_token text primary key,
  address text not null,
  platform text not null,
  updated_at integer not null
);
create index if not exists devices_address on devices(address);
create table if not exists watches (
  address text not null,
  mint text not null,
  created_at integer not null,
  primary key (address, mint)
);
create index if not exists watches_mint on watches(mint);
-- What each wallet held at its last import. Per wallet, never in the shared tokens card.
create table if not exists holdings (
  address text not null,
  mint text not null,
  value_usd real,
  updated_at integer not null,
  primary key (address, mint)
);
create table if not exists tokens (
  mint text primary key,
  risk_json text not null,
  updated_at integer not null
);
create table if not exists incidents (
  id text primary key,
  mint text not null,
  symbol text not null,
  pool text,
  rule text not null,
  severity text not null,
  title text not null,
  body text not null,
  amount_usd real,
  pct real,
  tx_signature text not null,
  at integer not null,
  replay integer not null default 0,
  run_id text not null default '', -- '' for live incidents so the unique key dedupes them
  owner text,
  source text not null,
  unique (tx_signature, rule, run_id)
);
create index if not exists incidents_mint_at on incidents(mint, at);
create index if not exists incidents_owner on incidents(owner);
-- Sales made through Exit Alarm that landed (PRD §8 GET /v1/exits). Per wallet.
create table if not exists exits (
  signature text primary key,
  address text not null,
  mint text not null,
  symbol text not null,
  name text not null,
  image_url text,
  in_amount text not null,
  in_decimals integer,
  out_mint text not null,
  out_amount text not null,
  in_usd real,
  out_usd real,
  at integer not null
);
create index if not exists exits_address_at on exits(address, at);
-- Quotes handed to a wallet, so /execute can check the order and record the sale even if
-- the server restarted in between. Pruned after an hour.
create table if not exists exit_orders (
  request_id text primary key,
  address text not null,
  mint text not null,
  out_mint text not null,
  in_decimals integer,
  quote_json text not null,
  at integer not null
);
`

export type DB = DatabaseSync

export function openDb(path: string): DB {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec('pragma journal_mode = wal; pragma foreign_keys = on;')
  db.exec(SCHEMA)
  return db
}
