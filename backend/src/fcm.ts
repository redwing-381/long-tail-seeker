// Sends Android push notifications through the FCM HTTP v1 API using the
// Firebase service account. Locally it's a git-ignored file in backend/; on the
// host it's the file's JSON in a secret variable. It never reaches the app.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { JWT } from 'google-auth-library'

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
export const ALERTS_CHANNEL_ID = 'exit-alerts' // must match the app's channel

export function hasServiceAccount(): boolean {
  return Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT)
}

function readServiceAccount(): string {
  const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  if (json) return json
  const path = process.env.FIREBASE_SERVICE_ACCOUNT
  if (path) return readFileSync(resolve(path), 'utf8')
  throw new Error('Set FIREBASE_SERVICE_ACCOUNT (file path) or FIREBASE_SERVICE_ACCOUNT_JSON (file contents)')
}

let auth: JWT | undefined
let projectId: string | undefined

function init(): { auth: JWT; projectId: string } {
  if (!auth || !projectId) {
    const credentials = JSON.parse(readServiceAccount()) as {
      project_id: string
      client_email: string
      private_key: string
    }
    projectId = credentials.project_id
    auth = new JWT({ email: credentials.client_email, key: credentials.private_key, scopes: [SCOPE] })
  }
  return { auth, projectId }
}

export type PushMessage = {
  token: string
  title: string
  body: string
  data?: Record<string, string>
}

export async function sendPush({ token, title, body, data }: PushMessage): Promise<string> {
  const { auth, projectId } = init()
  const { token: accessToken } = await auth.getAccessToken()
  if (!accessToken) throw new Error('Could not get an FCM access token')
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
    method: 'POST',
    headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      message: {
        token,
        notification: { title, body },
        data,
        android: { priority: 'HIGH', notification: { channel_id: ALERTS_CHANNEL_ID } },
      },
    }),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`FCM ${res.status}: ${text.slice(0, 400)}`)
  return (JSON.parse(text) as { name: string }).name
}
