// A tiny JSON router on node:http. Small surface, no framework to learn or update.
import type { IncomingMessage, ServerResponse } from 'node:http'

export class HttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export type Ctx = {
  req: IncomingMessage
  url: URL
  params: Record<string, string>
  body: unknown
  address: string | null // set by auth for protected routes
  token: string | null
}

export type Handler = (ctx: Ctx) => Promise<unknown> | unknown
type Route = { method: string; pattern: RegExp; keys: string[]; handler: Handler; auth: boolean }

export class Router {
  private routes: Route[] = []

  add(method: string, path: string, handler: Handler, opts: { auth?: boolean } = {}) {
    const keys: string[] = []
    const pattern = new RegExp(
      '^' +
        path.replace(/:([a-zA-Z]+)/g, (_, k: string) => {
          keys.push(k)
          return '([^/]+)'
        }) +
        '$',
    )
    this.routes.push({ method, pattern, keys, handler, auth: !!opts.auth })
    return this
  }

  match(method: string, pathname: string) {
    for (const r of this.routes) {
      if (r.method !== method) continue
      const m = r.pattern.exec(pathname)
      if (m) return { route: r, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) }
    }
    return null
  }
}

const MAX_BODY = 64 * 1024

export async function readJson(req: IncomingMessage): Promise<unknown> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    if (size > MAX_BODY) throw new HttpError(413, 'Request body too large')
    chunks.push(chunk as Buffer)
  }
  if (size === 0) return undefined
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'Body must be JSON')
  }
}

export function send(res: ServerResponse, status: number, body: unknown) {
  const json = JSON.stringify(body)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(json)
}

// Field helpers that throw 400s with readable messages.
export function obj(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Body must be a JSON object')
  return body as Record<string, unknown>
}
export function str(o: Record<string, unknown>, key: string, max = 4096): string {
  const v = o[key]
  if (typeof v !== 'string' || v.length === 0 || v.length > max)
    throw new HttpError(400, `"${key}" must be a non-empty string`)
  return v
}

// Fixed-window per-key rate limiter.
export function rateLimiter(perMinute: number) {
  const hits = new Map<string, { windowStart: number; count: number }>()
  return (key: string) => {
    const now = Date.now()
    const h = hits.get(key)
    if (!h || now - h.windowStart >= 60_000) {
      hits.set(key, { windowStart: now, count: 1 })
      return true
    }
    h.count++
    return h.count <= perMinute
  }
}
