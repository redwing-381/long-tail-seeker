// Records an incident once and pushes it to every device that should see it:
// live incidents go to everyone watching the token, replay incidents only to the
// user who started the replay. Push failures never lose the alert (it stays in the feed).
import type { DB } from './db.ts'
import { sendPush, type PushMessage } from './fcm.ts'
import { deleteDevice, deviceTokensFor, insertIncident, watchersOf } from './store.ts'
import type { Incident } from './types.ts'

export type Dispatch = (
  inc: Incident,
  opts?: { runId?: string; owner?: string },
) => Promise<{ stored: boolean; pushed: number }>

export function createDispatcher(
  db: DB,
  send: (m: PushMessage) => Promise<string> = sendPush,
  log = console,
): Dispatch {
  return async (inc, opts = {}) => {
    if (!insertIncident(db, inc, opts)) return { stored: false, pushed: 0 }
    const addresses = inc.replay ? (opts.owner ? [opts.owner] : []) : watchersOf(db, inc.mint)
    const tokens = deviceTokensFor(db, addresses)
    let pushed = 0
    await Promise.all(
      tokens.map(async (token) => {
        try {
          await send({
            token,
            title: inc.title,
            body: inc.body,
            data: { incidentId: inc.id, mint: inc.mint, rule: inc.rule, replay: String(inc.replay) },
          })
          pushed++
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e)
          // FCM says the token is dead: forget the device.
          if (/UNREGISTERED|FCM 404/.test(msg)) deleteDevice(db, token)
          log.warn(`[push] failed for one device: ${msg.slice(0, 160)}`)
        }
      }),
    )
    log.info(
      `[alert] ${inc.rule} ${inc.severity} ${inc.symbol} ${inc.replay ? '(replay) ' : ''}→ ${pushed}/${tokens.length} devices`,
    )
    return { stored: true, pushed }
  }
}
