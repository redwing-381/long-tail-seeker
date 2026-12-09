// Minimal CoinGecko Pro client. The key is read from the environment and never logged.

const BASE = 'https://pro-api.coingecko.com/api/v3'

export class CoinGeckoError extends Error {
  readonly status: number
  readonly path: string
  readonly body: string
  constructor(status: number, path: string, body: string) {
    super(`CoinGecko ${status} on ${path}: ${body.slice(0, 300)}`)
    this.status = status
    this.path = path
    this.body = body
  }
}

function apiKey(): string {
  const key = process.env.COINGECKO_API_KEY
  if (!key) throw new Error('COINGECKO_API_KEY is not set (backend/.env)')
  return key
}

export async function cg<T = unknown>(
  path: string,
  params: Record<string, string | number | undefined> = {},
): Promise<T> {
  const url = new URL(BASE + path)
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v))
  const res = await fetch(url, { headers: { accept: 'application/json', 'x-cg-pro-api-key': apiKey() } })
  const text = await res.text()
  if (!res.ok) throw new CoinGeckoError(res.status, path, text)
  return JSON.parse(text) as T
}

export function streamUrl(): string {
  return `wss://stream.coingecko.com/v1?x_cg_pro_api_key=${encodeURIComponent(apiKey())}`
}
