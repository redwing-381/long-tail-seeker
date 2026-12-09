import { $session, setSession } from '@/features/session/data-access/session-store'

// The backend base URL. In development it's the Mac, reached through
// `adb reverse tcp:8787 tcp:8787`. Release builds set EXPO_PUBLIC_API_URL.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly code: string | null
  constructor(status: number, message: string, code: string | null) {
    super(message)
    this.status = status
    this.code = code
  }
}

type Method = 'GET' | 'POST' | 'DELETE'

// `token` overrides the stored session, for calls made during sign-in.
export async function api<T>(method: Method, path: string, body?: unknown, opts: { token?: string } = {}): Promise<T> {
  const session = $session.get()
  const token = opts.token ?? session?.session
  const headers: Record<string, string> = { accept: 'application/json' }
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (token) headers.authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Can’t reach the Exit Alarm server. Check your connection and try again.', null)
  }

  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) {
    // An expired or unknown session: drop it so the app asks for sign-in again.
    if (res.status === 401 && session && !opts.token && token === session.session) setSession(null)
    const message = typeof json.error === 'string' ? json.error : `Request failed (${res.status})`
    throw new ApiError(res.status, message, typeof json.code === 'string' ? json.code : null)
  }
  return json as T
}
