# Exit Alarm: Product Requirements Document

| | |
|---|---|
| **Event** | Long Tail: a CoinGecko API Hackathon on Solana (Superteam Earn) |
| **Track** | Seeker Mobile Apps with CoinGecko Data |
| **Submission deadline** | 15 Dec 2026, 23:59 UTC (16 Dec, 05:29 IST). **Internal target: 15 Dec, 20:00 IST.** |
| **Results** | 22 Dec 2026. The backend must stay online until then, because judges install the APK. |
| **Team** | Solo (Solai), building with Claude Code |
| **Network** | Solana mainnet for CoinGecko data and the exit swap. Devnet for wallet sign-in tests. |
| **Companion docs** | `docs/PRIZES.md`, `CLAUDE.md`, `docs/PROGRESS.md` |
| **Status** | Draft v0.1 (2026-12-08). Sections marked **VERIFY** depend on the spike (§13). |

## 1. Summary
Exit Alarm watches the long-tail Solana tokens in your wallet and alerts your phone the moment someone starts heading for the exit. That means the token's **developer wallet selling**, or **liquidity being pulled** from its pool. You tap the alert, see what happened with CoinGecko data, and exit in one tap through your wallet. It is built for the Seeker, because an alarm only helps if it's in your pocket.

## 2. Problem
- People who hold small Solana tokens lose money in rug pulls: the developer dumps their allocation or removes the pool's liquidity. One 2026 study claims about 55% of new Solana tokens or pools eventually show rug-pull behaviour (arXiv 2603.24625; a single source, not independently checked).
- The warning signs are onchain and visible in real time, but holders find out minutes later from a price chart or a Telegram group, when it's too late.
- **Today's tools:** Telegram bots (STA, G-BOT) and webhook services (ChainAlert). No native mobile app found that sends push alerts for dev-wallet sells or liquidity pulls (research: `hackathon-kit/research/long-tail-seeker-2026.md`, 2026-12-08).
- **Who it's for:** someone holding a handful of memecoins or small-cap tokens on their phone, who can't watch charts all day.

## 3. Solution
1. **Connect your wallet** with Mobile Wallet Adapter and prove you own it with Sign-In with Solana. Watch-only mode for any address is a stretch goal.
2. **Exit Alarm imports your holdings** from CoinGecko's wallet balances and builds a risk profile for each token from CoinGecko token info: the developer's address and holding %, whether mint or freeze authority is still live, holder concentration, and pool liquidity.
3. **The backend watches every token's main pools around the clock:**
   - CoinGecko's live trade stream: every trade carries the sender's wallet (`tx_from_address`), which we match against the token's `developer_address`.
   - CoinGecko's `liquidity_events` feed, to catch liquidity being removed.
4. **When a rule fires,** your phone gets a push notification within seconds, even when it's locked.
5. **Tapping the alert** opens the token's incident timeline: what happened, when, how big, with sources. **Exit now** gets a Jupiter quote to USDC or SOL and you sign it with your wallet.

## 4. Goals and non-goals
- **Goals:**
  - A real alert, from real CoinGecko data, reaching a locked phone.
  - A clear incident screen.
  - A working MWA sign-in and an exit-swap signing flow that judges can run.
  - A replay of a real historical rug for the demo.
- **Non-goals:**
  - Predicting rugs before any onchain signal appears.
  - Covering every token type. Launchpad tokens with a known developer wallet come first.
  - Auto-selling on the user's behalf. The user always signs.
  - iOS.

## 5. End-to-end flows
**F1. Onboard**
1. Open the app and tap Connect. MWA opens the wallet; approve.
2. The app asks for a Sign-In with Solana signature, and the backend verifies it and issues a session.
3. The app registers its push token with the backend.
4. The backend imports the wallet's holdings (top 50 by value) and shows the watch list with risk badges.
5. The Seeker Genesis Token badge and `.skr` name show if present.
- **Failure paths:**
  - Wallet declined: back to connect, with a message.
  - Sign-in rejected: no session, so watching is disabled.
  - Push permission denied: an in-app banner says alerts arrive only while the app is open.
  - Empty wallet: an empty state that suggests adding a token by address.

**F2. Alert**
1. The backend sees a dev-wallet sell or a liquidity removal that crosses a rule threshold (§9).
2. It writes an alert record and sends a push to every device watching that token.
3. The phone shows "⚠ $XYZ: developer wallet sold 62% of its holdings ($41k) · 14:02", with sound and vibration.
- **Failure paths:**
  - Push delivery fails: the alert still appears in the in-app feed when the app opens.
  - Duplicate events: deduped by transaction signature.

**F3. Exit**
1. Tap the notification to open the incident timeline (events, amounts, price impact, attribution).
2. Tap "Exit now". The app fetches a Jupiter quote (token to USDC/SOL) and shows the expected amount and price impact.
3. Sign through MWA. The app submits the swap and shows the transaction link.
- **Failure paths:**
  - No route or too little liquidity: a clear "no exit route" state.
  - Signing rejected: back to the incident screen.
  - Swap fails: show the error and a retry.

**F4. Demo replay** (clearly labelled "Replay" in the UI)
1. In Settings, open Demo, pick a past rug and tap Replay.
2. The backend feeds that token's real historical trades and liquidity events (CoinGecko `trades/range` and `liquidity_events`) through **the same detector** at 30× speed.
3. Real pushes fire on the phone.

## 6. Architecture
```
Seeker / Android (Expo app, src/)            Backend (backend/, Node + TypeScript)                 External
┌──────────────────────────────┐   HTTPS    ┌───────────────────────────────────────┐   REST    ┌───────────────┐
│ MWA connect + SIWS            │──────────▶│ API: session, watch, alerts, quote     │─────────▶│ CoinGecko API │
│ Watch list, risk cards        │            │ CoinGecko proxy (key stays here)       │  WebSocket│ (pro, Analyst)│
│ Incident timeline + attribution│◀──────────│ Watcher: WS OnchainTrade + poll        │◀─────────│               │
│ Exit: Jupiter quote → MWA sign │            │   liquidity_events → Detector → Alerts │           └───────────────┘
│ Push receiver (FCM)            │◀── push ───│ Push sender (FCM HTTP v1)              │──────────▶ Firebase FCM
└──────────────────────────────┘            │ Replay runner (historical → detector)  │──────────▶ Jupiter quote API
                                             │ Store: SQLite (sessions, watches, alerts)│
                                             └───────────────────────────────────────┘
```
- The CoinGecko key exists **only** in `backend/.env`. The app never calls CoinGecko directly.
- The store is SQLite (Node's built-in `node:sqlite`). It's enough for one instance during the hackathon.
- Hosting is Railway (§10). In development the backend runs on the Mac (port 8787), reached through `adb reverse`.

## 7. Sponsor layers
### 7.1 CoinGecko API (the core: without it there's no product)
| Need | Endpoint | Notes |
|---|---|---|
| Import holdings | `GET /onchain/wallets/{address}/balances` | Solana support added 2026-12-01. Top 50 holdings. |
| Risk profile | `GET /onchain/networks/solana/tokens/{address}/info` | `developer_address`, `developer_holding_percentage`, `mint_authority`, `freeze_authority`, `holders.distribution_percentage`, `gt_score` |
| Main pools | `GET /onchain/networks/solana/tokens/{address}?include=top_pools` | Picks which pools to watch |
| Top holders | `GET /onchain/networks/solana/tokens/{address}/top_holders` | Max 40 on Solana. Rule R3. The pool itself appears as a holder with `label: "LP"`; skip labelled holders. |
| Live trades | WebSocket `OnchainTrade` (`wss://stream.coingecko.com/v1`) | **Verified 2026-12-08** with the hackathon key: short keys `txf` (sender), `ty` (`b`/`s`), `vo` (USD), `to` (base amount), `tx`, `pa`, `t`. 145/145 Solana trades carried `txf`. Auth via `?x_cg_pro_api_key=`. 10 sockets, 100 pools per channel per socket, 0.1 credit per message. |
| Liquidity changes | `GET /onchain/networks/solana/pools/{pool}/liquidity_events` | Polled, because there's no stream. **Verified 2026-12-08:** `kind` add/remove, `volume_in_usd`, `base_token_amount`, `tx_from_address`, `tx_hash`, `block_timestamp`; filter with `kind=remove&volume_in_usd_greater_than=`. **Only PumpSwap and Meteora DAMM v2 pools on Solana** (others return 400); history from May 2026. Bots add and remove ~$1, so always filter by size. |
| Pool reserve | WebSocket `OnchainPoolStats`, or `GET .../pools/{pool}` | Backup signal for R2 |
| Price and impact | `GET /onchain/simple/networks/solana/token_price/{addresses}` | Shows USD values |
| Replay | `GET .../pools/{pool}/trades/range`, `liquidity_events` | Analyst+ |
- **Attribution:** "On-chain data provided by GeckoTerminal" and "Data provided by CoinGecko", linked, next to every data block. Our computed labels ("High risk", alert severity) are marked as Exit Alarm's own.

### 7.2 Solana / Solana Mobile
- MWA connect and Sign-In with Solana (wallet ownership for the backend), through the template's `@wallet-ui/react-native-kit`.
- The exit swap is a real mainnet transaction, signed with MWA.
- Seeker extras that come with the template: the `.skr` domain and the Seeker Genesis Token "verified" badge.

## 8. Interfaces (locked after the spike; the app builds against mocks of these)
Base URL: the backend (Railway in production, `adb reverse tcp:8787 tcp:8787` in development). JSON everywhere. `(auth)` means `Authorization: Bearer <session>`. Errors are `{ error, code? }` with a 4xx/5xx status.
```
GET  /health                    → { ok, watcher }
POST /v1/auth/siws/challenge    → { nonce, message, domain }        message = SIWS statement; domain = SIWS domain; nonce is alphanumeric (wallets require it)
POST /v1/auth/siws/verify       { address, signedMessage, signature }  (both base64) → { session, address, expiresAt }
POST /v1/devices                { pushToken, platform: "android" }          (auth)
POST /v1/watch                  { wallet } → { tokens: TokenRisk[], skipped }  (auth; wallet must be the signed-in one; imports balances)
GET  /v1/watch                  → { tokens: TokenRisk[] }                   (auth)
POST /v1/watch/tokens           { mint } → { token: TokenRisk }             (auth; add by address, e.g. empty wallet)
DELETE /v1/watch/tokens/:mint   → { ok }                                    (auth)
GET  /v1/tokens/:mint           → TokenRisk & { events: Incident[] }        (auth; live incidents plus your own replays)
GET  /v1/alerts?cursor=         → { alerts: Alert[], next }                 (auth; newest first)
POST /v1/exit/quote             { mint, amount, outMint, decimals? } → { quote: ExitQuote, swapTx }   (auth; amount in base units; swapTx base64, unsigned; decimals only labels the history)
POST /v1/exit/execute           { signedTransaction, requestId } → { status, signature, error }   (auth; 403 if the quote was for another wallet; a landed sale is saved for GET /v1/exits)
POST /v1/exit/confirm           { requestId, signature } → { status: Success|Failed|Pending, signature, error }   (auth; since 1.0.7 the wallet signs AND sends single-signer sales via MWA sign_and_send_transactions; the server polls Solana RPC (SOLANA_RPC_URL, default public mainnet) up to ~45 s, checks the fee payer is the session's wallet (403 otherwise) and that it sold the quoted token (400), records the on-chain amounts, and re-checks a Pending sale once after 60 s. Sales needing another signer still use /v1/exit/execute)
GET  /v1/exits                   → { exits: ExitRecord[] }                   (auth; sales made through Exit Alarm, newest first; added 2026-12-12)
GET  /v1/wallet/tokens           → { tokens: WalletToken[] }                 (auth; the signed-in wallet's tokens minus stablecoins, with a watched flag; added 2026-12-12)
GET  /v1/discover/popular        → { tokens: TokenPick[] }                   (auth; top 20 Solana meme coins by market cap, CoinGecko /coins/markets + /coins/list; added 2026-12-13)
GET  /v1/discover/search?q=      → { tokens: TokenPick[] }                   (auth; 2–64 chars; GeckoTerminal /onchain/search/pools, tokens listed on CoinGecko first, max 10; added 2026-12-13)
GET  /, /icon.png, /.well-known/assetlinks.json   (public; home page, icon and Digital Asset Links; added 2026-12-12)
     The MWA identity uri is this server (1.0.4–1.0.5 used https://redwing-381.github.io; reverted in 1.0.6 because GitHub Pages sends "application/json; charset=utf-8", which Solana Mobile's asset-links verifier in Phantom rejects). assetlinks.json is served as exactly "application/json". The app asks POST /v1/auth/siws/challenge for { domain } = the identity's host; the server signs in only for hosts in SIWS_DOMAINS (default: the Railway host, redwing-381.github.io).
GET  /v1/demo/scenarios         → { scenarios: { id, title, summary, mint, pool, from, to }[] }
POST /v1/demo/replay            { scenarioId } → { runId }                  (auth)
GET  /v1/demo/runs/:id          → { status, events, processed, incidents }  (auth)

TokenRisk { mint, symbol, name, imageUrl, priceUsd, valueUsd, devAddress?, devHoldingPct?,
            mintAuthorityLive?, freezeAuthorityLive?, top10Pct?, liquidityUsd, pools: string[],
            riskLevel: "low"|"medium"|"high", riskReasons: string[],
            coverage: { devSell, lpRemove, whaleDump }, source }
Alert     { id, mint, symbol, pool, rule: "DEV_SELL"|"LP_REMOVE"|"WHALE_DUMP", severity: "warn"|"critical",
            title, body, amountUsd?, pct?, txSignature, at, replay: boolean, source }
Incident  = Alert (same shape; Alert is an Incident on a token you watch, or your own replay)
ExitRecord = { signature, mint, symbol, name, imageUrl, inAmount, inDecimals, outMint, outAmount, inUsd, outUsd, at }   amounts raw
WalletToken = { mint, symbol, name, imageUrl, balance, valueUsd, watched }
TokenPick = { mint, symbol, name, imageUrl, priceUsd, marketCapUsd, liquidityUsd, listed, watched }   (listed = on CoinGecko; copycats usually aren't)
ExitQuote { inputMint, outputMint, inAmount, outAmount, inUsdValue, outUsdValue, priceImpact, slippageBps,
            route: string[], router, requestId, expireAt }
Push data { incidentId, mint, rule, replay: "true"|"false" }   on channel "exit-alerts"
```
- Exit errors: `422 { code: "NO_ROUTE" | "INSUFFICIENT_FUNDS" }`, `502 { code: "UPSTREAM" }`.
- Exit uses Jupiter Swap API V2 (`/order` then `/execute`), keyless at 0.5 RPS (`JUPITER_API_KEY` optional).

## 9. Detection rules and threat model
**Rules (v1). Thresholds live in config and are shown as Exit Alarm's own judgement.**
- **R1 DEV_SELL:**
  - Fires on a trade on a watched pool where `tx_from_address == developer_address` and the trade is a sell.
  - Warn at ≥ 10% of the developer's holdings, or ≥ $5k. Critical at ≥ 50%.
- **R2 LP_REMOVE:**
  - Fires on a removal in `liquidity_events` of ≥ 25% of the pool's reserve (warn) or ≥ 60% (critical). Reserve before = current reserve + removed amount.
  - `liquidity_events` covers only PumpSwap and Meteora DAMM v2 pools. Pools on other DEXes (Raydium, Orca, Meteora DLMM) use the backup signal only, and the UI says so.
  - ~~Backup: the pool reserve dropping ≥ 40% within 5 minutes.~~ **Dropped 2026-12-08:** a reserve drop has no transaction to cite (rule 4), so on other DEXes the card says liquidity-pull alerts aren't available (`coverage.lpRemove = false`).
- **R3 WHALE_DUMP (MVP; promoted on 2026-12-08, see the pre-spike finding below):** a top-10 holder (from `top_holders`) sells ≥ 50% of their balance within 10 minutes. Matched on `tx_from_address` like R1.
- **Static warnings at watch time:** mint authority live, freeze authority live, developer holding > 20%, top 10 holders > 50%, **developer already sold out** (launchpad token with developer holding 0%).

**Pre-spike finding (2026-12-08, GeckoTerminal public API, 12 trending Solana tokens plus BONK, 10 answered):**
- `developer_address` was present on 10 of 10.
- `developer_holding_percentage` was **0.0 on 7 of 10**. Only 3 still held any (0.12%, 3.42%, and one other).
- So on established tokens, the developer has usually exited already. R1 matters mostly for young tokens. On older ones, the risk sits with big holders, which is why R3 is now MVP.
- Mint and freeze authority were "no" on 8 of 10 (2 returned no value).

**Non-negotiable rules**
1. The CoinGecko API key and the Firebase service account never leave `backend/.env`. They are never in the APK, never in git, never in logs.
2. The app never signs anything the user hasn't seen. The exit swap always shows the quote first, and it's never automatic.
3. The backend only watches wallets whose owner proved ownership with a SIWS signature. Watch-only addresses are a later, separate mode.
4. Every alert links its evidence: the transaction signature and a CoinGecko/GeckoTerminal source. No invented numbers. If data is missing, say so.
5. Replay alerts are always labelled as replay, in the push text and in the UI.

**Threats**
| Threat | Stop |
|---|---|
| Someone registers your wallet to see your holdings or alerts | SIWS-verified sessions. Watches are bound to the session's address. |
| The API key is pulled from the APK | The key is never in the app; everything goes through the proxy. |
| Proxy abuse burns the 500 calls/min limit | Only authenticated routes, per-session rate limits, caching for token info and holdings |
| False alarms (dev wallet moving to a new wallet or a CEX) | Only sells count for R1. Copy says "sold" and links the transaction. |
| The developer wallet is unknown | R1 is disabled for that token and the UI says "developer wallet unknown". R2 still runs. |

## 10. Decision log
| Decision | Why | When |
|---|---|---|
| Idea: Exit Alarm (B) out of A/B/C | Clearest gap (no native app), heaviest real use of CoinGecko data | 2026-12-08 |
| Expo template `expo-kit-wallet` | Official template; MWA, SIWS, `.skr` and Genesis badge already built in | 2026-12-07 |
| Push via FCM directly (`getDevicePushTokenAsync` + firebase-admin), not Expo's push service | Avoids an Expo account. Firebase is needed either way. | 2026-12-08 |
| SQLite, single backend instance | Hackathon scale | 2026-12-08 |
| Backend on plain Node 26: built-in `node:sqlite`, `node:http` router, TypeScript run directly | No native modules or build step to break on Railway; tiny surface | 2026-12-08 |
| Hosting: Railway, Hobby plan (always-on, volume for SQLite) | Holds the long-lived WebSocket without sleeping; deploys from the GitHub repo | 2026-12-08 |

## 11. Scope
- **MVP (must work in the demo):** F1, F2 with R1, R2 and R3, F3 (quote, sign, submit), F4 replay, attribution, README, APK.
- **Stretch, in priority order:**
  1. "Check from anywhere": Android's text-selection or share-sheet entry that opens a token's risk card and can add it to the watch list
  2. Watch-only addresses
  4. A home-screen widget showing the alarm state
  5. dApp Store submission package
- **Out of scope:** auto-sell, iOS, EVM chains, push for price-only moves.

## 12. Schedule and sync points (IST)
| Sync | When | Done when |
|---|---|---|
| S0 | Mon 8 Dec, night | PRD and PRIZES written. You submit the API key form and create the Firebase project. |
| S1 go/no-go | Tue 9 Dec, 20:00 | ✅ **Passed Mon 8 Dec** (all three checks; see `docs/PROGRESS.md` session 3). **Spike passes:** WebSocket trades with `tx_from_address` arrive for a live Solana pool; `liquidity_events` returns removals for a known past rug; an FCM push reaches the emulator. Interfaces locked. |
| S2 | Thu 11 Dec, 20:00 | Backend: auth, watch, detector R1+R2, alerts, push, replay, with tests. App screens built against mocks. |
| S3 | Fri 12 Dec, 22:00 | End to end on the emulator: connect, watch, replay, push, incident, exit quote, sign. Backend hosted. |
| S4 | Sat 13 Dec, 22:00 | Real mainnet exit tested with a small amount. Polish, attribution, Seeker extras. Stretch 1 if ahead. |
| Freeze | Sun 14 Dec, 23:00 | No new features. |
| Submit | Mon 15 Dec, 20:00 | README, APK on a GitHub release, 3-minute video, submission form |

## 13. Risks and fallbacks (decided now; blocked for more than 30 minutes means take the fallback)
| Risk | Check (spike) | Fallback |
|---|---|---|
| The hackathon key doesn't get the WebSocket, or `tx_from_address` is missing | Subscribe `OnchainTrade` on a busy pool. ✅ Passed 2026-12-08 | Poll `GET /pools/{pool}/trades` every 10 s (500 calls/min allows about 50 pools) |
| `developer_address` is missing for most tokens | Sample 20 tokens from a real wallet | R1 only where it's known; R2 everywhere; the UI is honest about coverage |
| `liquidity_events` lacks a usable remove amount | Call it for a known past rug. ✅ Passed 2026-12-08 (amount, sender, tx present; PumpSwap/Meteora DAMM v2 only) | Pool reserve drop from `OnchainPoolStats` or pool snapshots |
| FCM setup is blocked | Send a test push. ✅ Passed 2026-12-08 | Local notifications from the app while it runs (polling `/v1/alerts`), shown as a limitation |
| Exit can't be tested with real funds | — | Show the quote and sign; submit on mainnet only with a tiny amount; label it in the video |
| 8 GB Mac runs out of memory (crashed before) | — | Never run a Gradle build and the emulator at the same time; `./gradlew --stop` after builds |

## 14. Demo script (3 minutes; this is the acceptance test)
| Time | On screen | Proves |
|---|---|---|
| 0:00 | Hook: "Rugs happen in minutes, but you find out from a chart." A real rug from the replay set. | Problem |
| 0:15 | Connect through MWA, then SIWS. The Seeker verified badge and `.skr` name appear. | Solana Mobile, MWA, Seeker bonus |
| 0:35 | The watch list fills from wallet balances. Risk cards show developer holding %, mint authority, top 10 %, all with attribution. | CoinGecko data at work |
| 1:00 | Start Replay of a real past rug, then lock the phone. A push arrives: "⚠ Developer wallet sold 62%…" | Only makes sense on a phone |
| 1:25 | Tap it to open the incident timeline. A second push: "Liquidity pulled: 85% removed". | Detection from real data |
| 1:50 | "Exit now": Jupiter quote, MWA sign, transaction link | A real Solana action |
| 2:20 | How it works: CoinGecko endpoints, the detector, why the key stays server-side | Execution |
| 2:45 | Close: "An alarm belongs in your pocket." | Story |

## 15. Things you need to do (accounts and credentials)
- [x] Fill in the CoinGecko hackathon access form (deadline 12 Dec, 23:59 UTC) and send me a message when the key email arrives. **Never paste the key into chat:** put it in `backend/.env` yourself.
- [x] Create a Firebase project and add an Android app with package name (to be decided; see below). Download `google-services.json`, plus a service-account key for the backend (kept in `backend/`, git-ignored).
- [x] Hosting account: Railway, Hobby plan (2026-12-08).
- [x] App name **Exit Alarm**, Android package **`com.redwing381.exitalarm`** (decided 2026-12-08).
