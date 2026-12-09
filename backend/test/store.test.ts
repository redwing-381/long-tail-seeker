import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { openDb } from '../src/db.ts'
import * as store from '../src/store.ts'
import type { Incident } from '../src/types.ts'

const inc = (over: Partial<Incident> = {}): Incident => ({
  id: `id-${Math.random()}`,
  mint: 'MintA',
  symbol: 'A',
  pool: 'P',
  rule: 'LP_REMOVE',
  severity: 'critical',
  title: 't',
  body: 'b',
  txSignature: 'sig',
  at: '2026-12-08T15:35:20Z',
  replay: false,
  source: 's',
  ...over,
})

describe('store', () => {
  it('uses each nonce once', () => {
    const db = openDb(':memory:')
    const n = store.issueNonce(db)
    assert.match(n, /^[A-Za-z0-9]{8,}$/, 'SIWS nonces must be alphanumeric')
    assert.ok(store.consumeNonce(db, n, 300))
    assert.ok(!store.consumeNonce(db, n, 300))
    assert.ok(!store.consumeNonce(db, 'unknown', 300))
  })
  it('maps sessions to addresses', () => {
    const db = openDb(':memory:')
    const { token } = store.createSession(db, 'Addr1', 1)
    assert.equal(store.sessionAddress(db, token), 'Addr1')
    assert.equal(store.sessionAddress(db, 'nope'), null)
  })
  it('dedupes live incidents by tx and rule, but keeps separate replay runs', () => {
    const db = openDb(':memory:')
    assert.ok(store.insertIncident(db, inc()))
    assert.ok(!store.insertIncident(db, inc()))
    assert.ok(store.insertIncident(db, inc({ replay: true }), { runId: 'r1', owner: 'Addr1' }))
    assert.ok(store.insertIncident(db, inc({ replay: true }), { runId: 'r2', owner: 'Addr1' }))
  })
  it("builds a user's feed from watched tokens and their own replays only", () => {
    const db = openDb(':memory:')
    store.setWatches(db, 'Alice', ['MintA'])
    store.insertIncident(db, inc({ txSignature: 's1' }))
    store.insertIncident(db, inc({ txSignature: 's2', mint: 'MintB' }))
    store.insertIncident(db, inc({ txSignature: 's3', replay: true }), { runId: 'r', owner: 'Bob' })
    store.insertIncident(db, inc({ txSignature: 's4', replay: true }), { runId: 'r', owner: 'Alice' })
    const sigs = store
      .alertsFor(db, 'Alice', null)
      .alerts.map((a) => a.txSignature)
      .sort()
    assert.deepEqual(sigs, ['s1', 's4'])
  })
  it("shows a token's live incidents and the caller's own replays, newest run only", () => {
    const db = openDb(':memory:')
    store.insertIncident(db, inc({ txSignature: 'live' }))
    store.insertIncident(db, inc({ txSignature: 'rep', replay: true, title: 'old run' }), {
      runId: 'r1',
      owner: 'Alice',
    })
    store.insertIncident(db, inc({ txSignature: 'rep', replay: true, title: 'new run' }), {
      runId: 'r2',
      owner: 'Alice',
    })
    store.insertIncident(db, inc({ txSignature: 'bob', replay: true }), { runId: 'r3', owner: 'Bob' })
    const events = store.incidentsForMint(db, 'MintA', 'Alice')
    assert.deepEqual(events.map((e) => e.txSignature).sort(), ['live', 'rep'])
    assert.equal(events.find((e) => e.replay)?.title, 'new run')
  })
  it('pages the feed with a cursor', () => {
    const db = openDb(':memory:')
    store.setWatches(db, 'Alice', ['MintA'])
    for (let i = 0; i < 5; i++) store.insertIncident(db, inc({ txSignature: `s${i}` }))
    const p1 = store.alertsFor(db, 'Alice', null, 2)
    const p2 = store.alertsFor(db, 'Alice', Number(p1.next), 2)
    assert.deepEqual(
      p1.alerts.map((a) => a.txSignature),
      ['s4', 's3'],
    )
    assert.deepEqual(
      p2.alerts.map((a) => a.txSignature),
      ['s2', 's1'],
    )
  })
})
