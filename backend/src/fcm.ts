// Sends Android push notifications through the FCM HTTP v1 API using the
// Firebase service account. The service-account file never leaves backend/.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { GoogleAuth } from 'google-auth-library'

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
export const ALERTS_CHANNEL_ID = 'exit-alerts' // must match the app's channel

let auth: GoogleAuth | undefined
let projectId: string | undefined

function init(): { auth: GoogleAuth; projectId: string } {
  if (!auth || !projectId) {
    const path = process.env.FIREBASE_SERVICE_ACCOUNT
    if (!path) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set (backend/.env)')
    const keyFile = resolve(path)
    projectId = (JSON.parse(readFileSync(keyFile, 'utf8')) as { project_id: string }).project_id
    auth = new GoogleAuth({ keyFile, scopes: [SCOPE] })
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
  const accessToken = await auth.getAccessToken()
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
