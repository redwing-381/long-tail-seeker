# Exit Alarm: project memory

## What this is
A Seeker (Android) app that watches the long-tail Solana tokens in your wallet and pushes an alert when the developer wallet sells or liquidity is pulled, with a one-tap exit signed through Mobile Wallet Adapter. Built for the Long Tail hackathon (CoinGecko x Superteam), Seeker Mobile track, deadline **15 Dec 2026, 23:59 UTC**.
- Full spec: `docs/PRD.md` (the source of truth).
- Prize requirements: `docs/PRIZES.md`.
- Session log: `docs/PROGRESS.md`.
Read the relevant PRD section before touching a module.

## Stack
- `src/`: the Expo app (Expo 58, RN 0.88, Expo Router; routes in `src/app`, features in `src/features`). From the official `expo-kit-wallet` template: `@solana/kit`, `@wallet-ui/react-native-kit` (MWA), HeroUI Native, Uniwind. It's a dev-client build, not Expo Go.
- `backend/`: Node + TypeScript service. It holds the CoinGecko proxy, the watcher and detector, FCM push, the replay runner, and SQLite.
- Interfaces: PRD §8. They're locked after the S1 spike; change them only by editing the PRD first.
- Solana Mobile skills (docs) are in `.claude/skills/`. The CoinGecko skill and the CoinGecko docs MCP are installed at user level. Use them, and don't work from memory.

## Non-negotiable rules (never relax these while coding)
1. The CoinGecko API key and the Firebase service account live only in `backend/.env` / `backend/` (git-ignored). Never in the APK, git, logs or chat. The app never calls CoinGecko directly.
2. Never sign or submit a transaction the user hasn't seen. The exit always shows the quote first, and it's never automatic.
3. The backend watches only wallets proven with a SIWS signature.
4. No invented numbers. Every alert carries a transaction signature and a data source. Missing data is shown as missing.
5. Replay alerts are always labelled "Replay".
6. CoinGecko/GeckoTerminal attribution is linked and sits next to every block of their data. Our computed risk labels are marked as ours.

## Sponsor facts (checked against live docs 2026-12-08; re-check before relying on them)
- CoinGecko pro base `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`. Solana network id `solana`. 500 calls/min.
- Wallet endpoints (balances, pnl, trades, transfers) support Solana since 2026-12-01. Native SOL transfers aren't supported.
- Token info has `developer_address`, `developer_holding_percentage`, `mint_authority`, `freeze_authority`. `is_honeypot` may be `"unknown"`. The megafilter's `no_honeypot` doesn't work on Solana.
- WebSocket `wss://stream.coingecko.com/v1` (beta). `OnchainTrade` includes `tx_from_address` (since 2026-11-18).
- **Verified with the hackathon key (2026-12-08):** plan shows 500 req/min and 500k credits a month. The WebSocket works. Solana `OnchainTrade` messages use short keys: `txf` (sender), `ty` (`b`/`s`), `vo` (USD), `tx`, `pa`. Node's built-in `WebSocket` can't set headers, so pass the key as `?x_cg_pro_api_key=` and never log the URL.
- `liquidity_events` only covers **PumpSwap and Meteora DAMM v2** pools on Solana; other DEXes return 400. Bots add and remove about $1, so always use `volume_in_usd_greater_than`. Real rugs show up within seconds of pool creation (`backend/scripts/find-rugs.ts`).
- `top_holders` includes the pool itself with `label: "LP"`. Token info returns `mint_authority: "no"` as a string, not null.
- Webhooks are **not** part of hackathon access.
- Attribution: "Data provided by CoinGecko" / "On-chain data provided by GeckoTerminal", linked.
- The template's `.skr` and Genesis Token lookups always read mainnet through the public RPC.
- Versions change fast. Read the installed package's docs in `node_modules/` before using an API.

## Local dev on this Mac (8 GB RAM)
- Bash tool shells don't load `~/.zshrc`. Export these in each command:
  - `JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home`
  - `ANDROID_HOME=$HOME/Library/Android/sdk`
  - add `platform-tools` to `PATH`
- **Release signing (since 1.0.5):** release APKs are signed with Exit Alarm's own key, `~/.android-keys/exit-alarm-release.jks` (alias `exit-alarm`, SHA-256 `27:4C:5F:55:…:54:59`), never the public React Native debug key. Its path and password are in `~/.gradle/gradle.properties` (`EXIT_ALARM_STORE_FILE`, `EXIT_ALARM_STORE_PASSWORD`, `EXIT_ALARM_KEY_ALIAS`), which only the user edits; never read or print the password. `android/` is git-ignored, so after `expo prebuild` re-add the `release` signing config to `android/app/build.gradle`. The asset links (`backend/src/identity.ts` and the `redwing-381.github.io` repo) list this key only.
- **Never run a Gradle build and the emulator at the same time.** That crashed the emulator once. Run `cd android && ./gradlew --stop` after builds.
- The emulator is `Medium_Phone_API_37.0`, with Fake Wallet installed.
- Run loop:
  0. `cd backend && npm run dev` (port 8787), then `adb reverse tcp:8787 tcp:8787` so the app reaches it as localhost
  1. `adb reverse tcp:8081 tcp:8081`
  2. `npx expo start --dev-client` (prefix `EXPO_PUBLIC_API_URL=https://long-tail-seeker-production.up.railway.app` to use the hosted server; then step 0 isn't needed)
  3. Open the deep link `long-tail-seeker://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081`
  - Deny the "nearby devices" prompt; it isn't needed.
- macOS has no `timeout` command. Use polling loops.

## Verified patterns (only code seen working)
- Backend: `cd backend && npm test` (node:test), `npm run dev` (port 8787, watcher on), `npm run e2e` (throwaway wallet drives sign-in, add token and replay against a running server), `npm run dry-run -- <scenarioId>`, `npm run find:scenarios`.
- MWA connect, devnet balance and Sign Message work against Fake Wallet (2026-12-07). Screenshots are in `docs/screenshots/`.
- App against the local backend (2026-12-09): Fake Wallet sign-in → session → device registered → add token → token screen → demo replay → real push in the shade → tap opens the incident timeline. Screenshots `docs/screenshots/05`–`10`. The app's base URL is `EXPO_PUBLIC_API_URL` (default `http://localhost:8787`).
- Driving Fake Wallet from adb: approve within a few seconds (script it). Android freezes the backgrounded app after ~60 s and MWA then times out.
- Railway-style run (2026-12-09): with no `.env`, the backend reads `COINGECKO_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_JSON` (file contents) and `PORT` from the environment and puts SQLite under `RAILWAY_VOLUME_MOUNT_PATH`. Railway setup: root directory `/backend`, volume at `/data`, health check `/health`. **Live:** https://long-tail-seeker-production.up.railway.app (e2e and a real push verified 2026-12-09). Release app builds use it by default (`api-client.ts`).
- Jupiter Swap V2 `/order`: `priceImpact` is a percent (negative = loss); `priceImpactPct` is a fraction (checked 2026-12-09).
- FCM push end to end (2026-12-08): the app's `usePushRegistration` logs the device token in dev; `cd backend && npm run push:test -- <token>` delivers to the `exit-alerts` channel. Auth uses the `JWT` client from google-auth-library (the `keyFile` and `credentials` options are deprecated).

## Error → fix log
| Error / symptom | Cause | Fix |
|---|---|---|
| `adb install`: "Can't find service: package" | The emulator's system_server died from Mac memory pressure during the Gradle build | `./gradlew --stop`, then `adb emu kill`, then cold-boot with `-no-snapshot-load` |
| `brew install --cask zulu@17` fails asking for sudo | The cask needs a password | Use the `brew install openjdk@17` formula |
| FCM `SERVICE_NOT_AVAILABLE`, no push token | The app started before Google Play services was ready after a cold emulator boot | Force-stop the app and relaunch it a minute after boot |
| "System UI isn't responding" on the emulator | Mac memory pressure | Tap Wait. Keep Gradle off while the emulator runs |
| Fake Wallet stuck on "awaiting requests"; logcat `nonce must be at least 8 alphanumeric characters` | Backend nonce was base64url (`-`, `_`) | Nonces are hex now (`store.issueNonce`) |
| Backend: "Signed message is not a Sign-In with Solana message" | `@wallet-ui/react-native-kit` 4.4 TextEncodes MWA's base64 `signed_message`/`signature` instead of decoding | `signInFieldToBase64` in `use-session.ts` tries raw, base64 (any padding, URL-safe) and base58 and keeps the reading that is a SIWS message / 64-byte signature |
| MWA `TimeoutException: Timed out waiting for response` | Wallet approval took >60 s; Android froze the backgrounded app | Approve faster; retry |
| Uniwind classes on a `Pressable` (padding, border colour) don't apply | Pressable styling quirk | Put the classes on a `View` inside the `Pressable` |
| Real phone: sign-in signed in Solflare, then "Can't reach the Exit Alarm server" | Android 15+/HyperOS firewalls background apps (`blocked=APP_BACKGROUND`); the app called the server ~40 ms before it was back in front | `afterWalletReturn()` waits for `AppState` active and retries a refused request once; used for SIWS verify and exit execute |
| Real phone (Solflare): "Signed message is not a Sign-In with Solana message" | Solflare sends `signed_message` as **unpadded** base64; the old check required length % 4 == 0 | Same decoder fix; logcat shows `[sign-in] message: base64` |
| Real phone: Solflare opens but never shows the request; app logs repeat `WebSockets error` | Solflare's own "Back up your wallet" screen sits in front and its MWA server never starts | Finish the backup in Solflare first. A few `ECONNREFUSED` retries in the first ~4 s are normal |
| Real phone: Solflare signs, then "The sale didn't go through: Transaction expired" (Jupiter /execute -1005) | The sell screen kept one Jupiter order forever; sliding again after a wallet cancel sent a transaction whose blockhash had expired (~1 min) | The quote refreshes every 20 s while on screen and one older than 25 s is re-fetched, not sent (`exit-feature-entry.tsx`). Real sales verified on Solflare 2026-12-12 |
| Real phone: Solflare blocks the sale with "Scam site detected" (from 12 Dec, after earlier sales passed); sign-in still works | Unknown: Solflare's server-side verdict, not its public blocklist; its service sits behind Cloudflare's bot check and its log gives no reason. Not the identity domain (Railway → `redwing-381.github.io` → Railway), not the route (`excludeRouters=okx,dflow,jupiterz`), not the public debug key (own key since 1.0.5), not a failing identity check (Phantom logs `DAL verification … true` on 1.0.6) | Unresolved (2026-12-13). Narrowed down: Solflare sales worked in 1.0.1, whose MWA identity was the app link `long-tail-seeker://long-tail-seeker`; every build since 1.0.2 presents a web identity on a shared free host (`*.up.railway.app`, `github.io`) and is blocked. jup.ag's swap passes in Solflare, and Solflare's browser opens our server with no warning, so the verdict most likely weighs the requesting origin. An owned domain might pass; the user chose to stay with Phantom. Going back to the app-link identity is ruled out: it would hide the origin from the check. README tells users to sign in and sell with Phantom, which works end to end on 1.0.6. The user reports it to Solflare |
| Real phone: Phantom dims its screen and never shows the sign-in request; Phantom logs `DAL verification failed for https://redwing-381.github.io … Could not verify package` | Phantom uses Solana Mobile's asset-links verifier, which requires the `assetlinks.json` content type to be exactly `application/json`. GitHub Pages and our `send()` helper both sent `application/json; charset=utf-8` | 1.0.6: the server sends exactly `application/json` and the identity is the Railway server again (GitHub Pages can't set headers). Check with `curl -w "%{content_type}"` |
| 1.0.7 (reverted): the wallet signs and sends the sale (MWA `sign_and_send_transactions`); Solflare still says "Scam site detected", and Phantom signs but the sale never lands | Solflare's block doesn't depend on who sends the sale. Jupiter `/swap/v2/order` transactions are built for Jupiter's own landing (`POST /execute`); sent through a normal RPC with their low priority fee (~1,103 µlamports/CU) they get dropped. Self-sending would need `/build` and our own fees | Reverted to 1.0.6 (2026-12-13): the wallet only signs and the backend sends through Jupiter `/execute`. The refused transaction was an ordinary Jupiter v6 route (BOME → SOL, open and close wSOL), with no fee to us |
| Real phone (Phantom): "The sale didn't go through: Computational budget exceeded"; the failed transaction lands and costs the network fee | Phantom appends two Lighthouse guard instructions (`L2TExMFK…`, ~11k CU) when it signs; Jupiter `/order` sets the compute-unit limit to what its simulation used (48,731), so the guards run out | `withComputeHeadroom()` (`backend/src/compute-budget.ts`) adds 100k CU to the limit of single-signer orders before the wallet sees them (2026-12-13). Server-only, no app rebuild |
| App edits don't show up after saving | Metro was started with `CI=1`, which turns off file watching | Start Metro without `CI=1` (stdin from `/dev/null`) while iterating on UI |

## Decided: do not revisit
- The idea is Exit Alarm, chosen over a receipt-to-stocks app and a "check from anywhere" app (2026-12-08). "Check from anywhere" is stretch goal 1.
- Push uses FCM directly, not the Expo push service.
- Hosting is Railway, Hobby plan (2026-12-08). Secrets go in Railway's variables, never in the repo.
- The backend is plain Node 26 running `.ts` files directly (type stripping, `--env-file`). There's no build step, so only erasable TypeScript is allowed: no enums and no constructor parameter properties.

## Conventions
- One logical change per commit. Judges read the history. Messages are imperative.
- Nothing is done until tests and `tsc --noEmit` pass.
- UI uses the kit in `src/features/ui/` (tokens, `Txt`, `Button`, `Card`, `Screen`, haptics, motion), not HeroUI or raw colours. Tappable things use `PressableScale`.
- The app talks to the real backend (local in development); there are no mocks. Say in the README what's real and what's replay.
- Blocked for more than 30 minutes? Take the fallback in PRD §13 and note it in `docs/PROGRESS.md`.
