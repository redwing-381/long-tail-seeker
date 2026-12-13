// HTTP API (PRD §8). Every route except health, the SIWS handshake and the
// scenario list needs a session from a verified Sign-In with Solana.
import { createServer } from 'node:http'
import type { Dispatch } from './alerts.ts'
import { isSolanaAddress } from './base58.ts'
import { CoinGeckoError } from './coingecko.ts'
import { config } from './config.ts'
import type { DB } from './db.ts'
import { ConfirmError, confirmSale, isSignature } from './confirm.ts'
import { ExitError, exitExecute, exitQuote } from './exit.ts'
import { popularTokens, searchTokens } from './discover.ts'
import { APP_ICON_PNG, HOME_PAGE_HTML, assetLinks } from './identity.ts'
import { HttpError, Router, obj, rateLimiter, readJson, send, str, type Ctx } from './http.ts'
import { getRun, listScenarios, startReplay } from './replay.ts'
import { checkSiws } from './siws.ts'
import * as store from './store.ts'
import {
  addToken,
  forWallet,
  importWallet,
  refreshHoldings,
  removeToken,
  riskForMint,
  walletTokens,
  watchList,
} from './tokens.ts'

export const SIWS_STATEMENT = 'Sign in to Exit Alarm to get alerts for the tokens in this wallet.'

export type AppDeps = {
  db: DB
  dispatch: Dispatch
  onWatchesChanged?: () => void
  status?: () => unknown
}

const b64 = (s: string, field: string): Uint8Array => {
  const buf = Buffer.from(s, 'base64')
  if (buf.length === 0) throw new HttpError(400, `"${field}" must be base64`)
  return new Uint8Array(buf)
}
const mintParam = (m: string) => {
  if (!isSolanaAddress(m)) throw new HttpError(400, 'That isn’t a Solana token address. Check you copied all of it.')
  return m
}

export function buildRouter(deps: AppDeps): Router {
  const { db } = deps
  const changed = () => deps.onWatchesChanged?.()
  const r = new Router()

  // Record a landed sale in History, then refresh balances. History is a convenience: a failure
  // here must never turn a landed sale into an error. Amounts come from the chain or Jupiter's
  // result; the quote is the fallback.
  function recordSale(
    address: string,
    order: ReturnType<typeof store.loadExitOrder>,
    signature: string,
    inAmount: string | null,
    outAmount: string | null,
  ) {
    if (order) {
      try {
        const token = store.loadTokenRisk(db, order.mint)?.risk
        store.insertExit(db, address, {
          signature,
          mint: order.mint,
          symbol: token?.symbol ?? '',
          name: token?.name ?? '',
          imageUrl: token?.imageUrl ?? null,
          inAmount: inAmount ?? order.quote.inAmount,
          inDecimals: order.inDecimals,
          outMint: order.outMint,
          outAmount: outAmount ?? order.quote.outAmount,
          inUsd: order.quote.inUsdValue ?? null,
          outUsd: order.quote.outUsdValue ?? null,
          at: Date.now(),
        })
      } catch (e) {
        console.error('[exit] could not save the sale to history', e)
      }
    }
    // Balances take a moment to show up in CoinGecko's index; refresh a little later.
    setTimeout(
      () => void refreshHoldings(db, address).catch((e) => console.warn('[exit] holdings refresh failed', e)),
      8000,
    ).unref()
  }

  r.add('GET', '/health', () => ({ ok: true, watcher: deps.status?.() ?? null }))

  // ---- auth ----
  // The app may name the domain to sign in for (its identity site); otherwise it's the host the
  // request came in on. Either way it must be one of ours, or the default is used.
  r.add('POST', '/v1/auth/siws/challenge', (ctx) => {
    const asked = ctx.body && typeof ctx.body === 'object' ? (ctx.body as { domain?: unknown }).domain : undefined
    return {
      nonce: store.issueNonce(db),
      message: SIWS_STATEMENT,
      domain: signInDomain(
        typeof asked === 'string' ? asked : (ctx.req.headers['x-forwarded-host'] ?? ctx.req.headers.host),
      ),
    }
  })

  r.add('POST', '/v1/auth/siws/verify', (ctx) => {
    const b = obj(ctx.body)
    const address = str(b, 'address', 64)
    if (!isSolanaAddress(address)) throw new HttpError(400, 'That isn’t a Solana wallet address.')
    const check = checkSiws({
      address,
      signedMessage: b64(str(b, 'signedMessage', 8192), 'signedMessage'),
      signature: b64(str(b, 'signature', 256), 'signature'),
      expectedDomain: config.siwsDomains,
      now: new Date(),
    })
    if (!check.ok) {
      console.warn(`[siws] rejected: ${check.reason}`)
      throw new HttpError(401, 'We couldn’t verify your wallet’s signature. Try signing in again.')
    }
    if (!check.fields.nonce || !store.consumeNonce(db, check.fields.nonce, config.nonceTtlSeconds)) {
      throw new HttpError(401, 'Sign-in took too long. Try again.')
    }
    const s = store.createSession(db, address, config.sessionDays)
    return { session: s.token, address, expiresAt: new Date(s.expiresAt).toISOString() }
  })

  // ---- devices ----
  r.add(
    'POST',
    '/v1/devices',
    (ctx) => {
      const b = obj(ctx.body)
      const platform = str(b, 'platform', 16)
      if (platform !== 'android') throw new HttpError(400, 'Only android is supported')
      store.upsertDevice(db, ctx.address!, str(b, 'pushToken', 512), platform)
      return { ok: true }
    },
    { auth: true },
  )

  // ---- watch list ----
  r.add(
    'POST',
    '/v1/watch',
    async (ctx) => {
      const wallet = str(obj(ctx.body), 'wallet', 64)
      // Rule 3: only the wallet proven with SIWS.
      if (wallet !== ctx.address) throw new HttpError(403, 'You can only watch the wallet you signed in with')
      const res = await importWallet(db, wallet)
      changed()
      return res
    },
    { auth: true },
  )
  r.add('GET', '/v1/watch', async (ctx) => ({ tokens: await watchList(db, ctx.address!) }), { auth: true })
  r.add('GET', '/v1/wallet/tokens', async (ctx) => ({ tokens: await walletTokens(db, ctx.address!) }), {
    auth: true,
  })
  // Tokens to watch without an address: popular meme coins, and search by name or symbol.
  r.add('GET', '/v1/discover/popular', async (ctx) => ({ tokens: await popularTokens(db, ctx.address!) }), {
    auth: true,
  })
  r.add(
    'GET',
    '/v1/discover/search',
    async (ctx) => {
      const q = (ctx.url.searchParams.get('q') ?? '').trim()
      if (q.length < 2 || q.length > 64) throw new HttpError(400, 'Type 2 to 64 characters to search')
      return { tokens: await searchTokens(db, ctx.address!, q) }
    },
    { auth: true },
  )
  r.add(
    'POST',
    '/v1/watch/tokens',
    async (ctx) => {
      const token = await addToken(db, ctx.address!, mintParam(str(obj(ctx.body), 'mint', 64)))
      changed()
      return { token }
    },
    { auth: true },
  )
  r.add(
    'DELETE',
    '/v1/watch/tokens/:mint',
    async (ctx) => {
      await removeToken(db, ctx.address!, mintParam(ctx.params.mint))
      changed()
      return { ok: true }
    },
    { auth: true },
  )

  // ---- tokens and alerts ----
  r.add(
    'GET',
    '/v1/tokens/:mint',
    async (ctx) => {
      const mint = mintParam(ctx.params.mint)
      const risk = forWallet(db, ctx.address!, await riskForMint(db, mint))
      return { ...risk, events: store.incidentsForMint(db, mint, ctx.address!) }
    },
    { auth: true },
  )
  r.add(
    'GET',
    '/v1/alerts',
    (ctx) => {
      const c = ctx.url.searchParams.get('cursor')
      const cursor = c && /^\d+$/.test(c) ? Number(c) : null
      return store.alertsFor(db, ctx.address!, cursor)
    },
    { auth: true },
  )

  // ---- exit ----
  r.add(
    'POST',
    '/v1/exit/quote',
    async (ctx) => {
      const b = obj(ctx.body)
      const amount = str(b, 'amount', 40)
      if (!/^\d+$/.test(amount) || amount === '0')
        throw new HttpError(400, '"amount" must be a positive integer in base units')
      const outMint = mintParam(str(b, 'outMint', 64))
      const mint = mintParam(str(b, 'mint', 64))
      // Optional: the token's decimals, so the history can show the amount sold.
      const decimals =
        Number.isInteger(b.decimals) && Number(b.decimals) >= 0 && Number(b.decimals) <= 18 ? Number(b.decimals) : null
      const res = await exitQuote({ mint, amount, outMint, taker: ctx.address! })
      store.saveExitOrder(db, {
        address: ctx.address!,
        mint,
        outMint,
        inDecimals: decimals,
        quote: res.quote,
        at: Date.now(),
      })
      return res
    },
    { auth: true },
  )
  r.add(
    'POST',
    '/v1/exit/execute',
    async (ctx) => {
      const b = obj(ctx.body)
      const requestId = str(b, 'requestId', 256)
      const order = store.loadExitOrder(db, requestId)
      if (order && order.address !== ctx.address) throw new HttpError(403, 'This quote belongs to another wallet')
      const result = await exitExecute({ signedTransaction: str(b, 'signedTransaction', 4096), requestId })
      const landed = !!result.signature && result.status.toLowerCase() === 'success'
      console.info(
        `[exit] execute status=${result.status} code=${result.code ?? '-'} order=${order ? 'found' : 'missing'} sig=${result.signature?.slice(0, 8) ?? '-'}`,
      )
      if (landed) {
        const raw = (v: unknown) => (typeof v === 'string' && /^\d+$/.test(v) ? v : null)
        recordSale(
          ctx.address!,
          order,
          result.signature!,
          raw(result.inputAmountResult),
          raw(result.outputAmountResult),
        )
      }
      return result
    },
    { auth: true },
  )

  // The wallet signed and sent the sale itself (sign_and_send_transactions); the app sends its
  // signature. Wait for it on-chain, check it's this wallet's sale, and record the real amounts.
  r.add(
    'POST',
    '/v1/exit/confirm',
    async (ctx) => {
      const b = obj(ctx.body)
      const requestId = str(b, 'requestId', 256)
      const signature = str(b, 'signature', 100)
      if (!isSignature(signature)) throw new HttpError(400, 'Not a transaction signature')
      const order = store.loadExitOrder(db, requestId)
      if (!order) throw new HttpError(404, 'This quote has expired. Get a new quote.')
      if (order.address !== ctx.address) throw new HttpError(403, 'This quote belongs to another wallet')
      try {
        const result = await confirmSale({ signature, owner: order.address, mint: order.mint, outMint: order.outMint })
        console.info(`[exit] confirm status=${result.status} sig=${signature.slice(0, 8)}`)
        if (result.status === 'Success') recordSale(order.address, order, signature, result.inAmount, result.outAmount)
        if (result.status === 'Pending') {
          // Not confirmed yet: look once more a minute later, so a sale that lands still shows in History.
          setTimeout(() => {
            void confirmSale({
              signature,
              owner: order.address,
              mint: order.mint,
              outMint: order.outMint,
              timeoutMs: 0,
            })
              .then(
                (r) => r.status === 'Success' && recordSale(order.address, order, signature, r.inAmount, r.outAmount),
              )
              .catch((e) => console.warn('[exit] late confirm failed', e))
          }, 60_000).unref()
        }
        return {
          status: result.status,
          signature,
          error:
            result.status === 'Pending'
              ? "Your wallet sent the sale, but it hasn't confirmed yet. Check History in a minute."
              : result.error,
        }
      } catch (e) {
        if (e instanceof ConfirmError) throw new HttpError(e.status, e.message)
        throw e
      }
    },
    { auth: true },
  )

  r.add('GET', '/v1/exits', (ctx) => ({ exits: store.exitsFor(db, ctx.address!) }), { auth: true })

  // ---- demo replay ----
  r.add('GET', '/v1/demo/scenarios', () => ({ scenarios: listScenarios() }))
  r.add(
    'POST',
    '/v1/demo/replay',
    (ctx) => {
      const b = obj(ctx.body)
      try {
        const run = startReplay(deps.dispatch, str(b, 'scenarioId', 100), ctx.address!)
        return { runId: run.id }
      } catch (e) {
        throw new HttpError(400, e instanceof Error ? e.message : 'Bad scenario')
      }
    },
    { auth: true },
  )
  r.add(
    'GET',
    '/v1/demo/runs/:id',
    (ctx) => {
      const run = getRun(ctx.params.id, ctx.address!)
      if (!run) throw new HttpError(404, 'This replay has ended. Start it again.')
      return run
    },
    { auth: true },
  )

  return r
}

// The sign-in domain for a request: the host it came in on, when that host is one of ours.
export function signInDomain(host: string | string[] | undefined): string {
  const h = (Array.isArray(host) ? host[0] : host)?.split(',')[0]?.trim().toLowerCase().replace(/:\d+$/, '')
  return h && config.siwsDomains.includes(h) ? h : config.siwsDomains[0]
}

export function createApp(deps: AppDeps) {
  const router = buildRouter(deps)
  const allow = rateLimiter(config.rateLimitPerMinute)

  return createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    // Public files wallets fetch to show and verify the app (see identity.ts).
    if (req.method === 'GET' && url.pathname === '/icon.png') {
      res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' })
      return void res.end(APP_ICON_PNG)
    }
    // Exactly "application/json", with no charset: Solana Mobile's asset-links verifier, used by
    // Phantom to check the app's identity, rejects any other content type.
    if (req.method === 'GET' && url.pathname === '/.well-known/assetlinks.json') {
      res.writeHead(200, { 'cache-control': 'public, max-age=300', 'content-type': 'application/json' })
      res.end(JSON.stringify(assetLinks()))
      return
    }
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, {
        'cache-control': 'public, max-age=300',
        'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
        'content-type': 'text/html; charset=utf-8',
        'x-content-type-options': 'nosniff',
      })
      return void res.end(HOME_PAGE_HTML)
    }
    try {
      const m = router.match(req.method ?? 'GET', url.pathname)
      if (!m) throw new HttpError(404, 'Not found')
      const ctx: Ctx = { req, url, params: m.params, body: await readJson(req), address: null, token: null }
      if (m.route.auth) {
        const auth = req.headers.authorization ?? ''
        const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
        const address = token ? store.sessionAddress(deps.db, token) : null
        if (!address) throw new HttpError(401, 'Your sign-in expired. Sign in again.')
        if (!allow(token)) throw new HttpError(429, 'Too many requests. Wait a few seconds and try again.')
        ctx.address = address
        ctx.token = token
      }
      send(res, 200, (await m.route.handler(ctx)) ?? { ok: true })
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: e.message })
      if (e instanceof ExitError)
        return send(res, e.code === 'UPSTREAM' ? 502 : 422, { error: e.message, code: e.code })
      if (e instanceof CoinGeckoError) {
        // Never echo upstream bodies verbatim; they can include request details.
        const status = e.status === 404 ? 404 : e.status === 429 ? 503 : 502
        return send(res, status, {
          error:
            e.status === 404
              ? 'We couldn’t find this token on GeckoTerminal. Check the address.'
              : 'Market data isn’t available right now. Try again in a moment.',
        })
      }
      console.error('[http] unexpected error', e)
      send(res, 500, { error: 'The Exit Alarm server had a problem. Try again in a moment.' })
    }
  })
}
