// Entry point: opens the database, starts the watcher and the HTTP API.
import { warmDiscover } from './discover.ts'
import { createDispatcher } from './alerts.ts'
import { config } from './config.ts'
import { openDb } from './db.ts'
import { hasServiceAccount } from './fcm.ts'
import { createApp } from './server.ts'
import { Watcher } from './watcher.ts'

for (const key of ['COINGECKO_API_KEY']) {
  if (!process.env[key]) {
    console.error(`${key} is not set. Copy backend/.env.example to backend/.env and fill it in.`)
    process.exit(1)
  }
}

if (!hasServiceAccount()) console.warn('No Firebase service account set: alerts are stored but push is off.')

const db = openDb(config.dbPath)
const dispatch = createDispatcher(db)
const watcher = config.watcherEnabled ? new Watcher(db, dispatch) : null
watcher?.start()

const server = createApp({
  db,
  dispatch,
  onWatchesChanged: () => void watcher?.sync(),
  status: () => watcher?.status() ?? { disabled: true },
})

server.listen(config.port, () => {
  console.log(`Exit Alarm backend on :${config.port} (db ${config.dbPath})`)
  warmDiscover()
})

const shutdown = () => {
  watcher?.stop()
  server.close(() => process.exit(0))
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
