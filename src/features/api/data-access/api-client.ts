import { $session, setSession } from '@/features/session/data-access/session-store'

// The backend base URL. Release builds use the hosted server. In development it's the
// Mac, reached through `adb reverse tcp:8787 tcp:8787`. EXPO_PUBLIC_API_URL overrides both.
// The URL is public; no secret lives in the app.
export const HOSTED_API_URL = 'https://long-tail-seeker-production.up.railway.app'
// The app's web identity, shown by wallets with our name and icon: the server serves the icon,
// a home page and the Digital Asset Links file tying it to this app. Not GitHub Pages: it sends
// "application/json; charset=utf-8", and Phantom's verifier accepts only "application/json".
export const IDENTITY_URL = HOSTED_API_URL
export const IDENTITY_DOMAIN = new URL(IDENTITY_URL).host
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? (__DEV__ ? 'http://localhost:8787' : HOSTED_API_URL)
).replace(/\/$/, '')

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
    const message =
      typeof json.error === 'string'
        ? json.error
        : res.status >= 500
          ? 'The Exit Alarm server had a problem. Try again in a moment.'
          : 'That didn’t work. Try again in a moment.'
    throw new ApiError(res.status, message, typeof json.code === 'string' ? json.code : null)
  }
  return json as T
}
