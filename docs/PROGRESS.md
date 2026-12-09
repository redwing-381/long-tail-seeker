# Progress log

One entry per work session, newest first.

## Session 7 (2026-12-10): app redesign
### Done
- One design system in `src/features/ui/`:
  - tokens: dark and light palettes, red only for danger and the exit;
  - Manrope type (`Txt`);
  - `PressableScale` press springs;
  - haptics: tap, select, success/error, a commit buzz on the sell slide;
  - motion: one entrance per screen, skeletons, a progress bar, shake on errors, a flash on the incident a push opened;
  - `SlideToConfirm`, `Segmented`, `Card`/`Pill`/`Notice`, `Screen`, `EmptyState`.
- New icon, splash and notification icon (an alarm ring with an exit arrow).
- Every screen rebuilt with the kit:
  - sign-in with step progress;
  - Watch status card with the latest alert;
  - Alerts grouped by day;
  - token timeline, risk meter and facts;
  - sell flow: amount, then quote, then slide to sell, then a success check;
  - demo replay with live progress;
  - Settings with an appearance switch;
  - Network screen.
- Removed the template's unused shell UI.
- Backend: liquidity under $1 now reads "under $1" in the risk reasons.
### Verified (emulator against Railway)
- Watch, Alerts, token, sell ("you don't hold"), demo replay with a real push showing the new icon, Settings, light and dark.
- Screenshots `docs/screenshots/11`–`16`.
### Not verified
- The quote card and slide-to-sell need a wallet that holds the token (the real mainnet sale test, S4).
- Haptics only buzz on a real phone.

## Session 6 (2026-12-09): ready for Railway
### Done
- Backend runs from environment variables alone: `FIREBASE_SERVICE_ACCOUNT_JSON` holds the service-account JSON on the host, the database goes to the attached volume (`RAILWAY_VOLUME_MOUNT_PATH`), Node is pinned to 26.x, and the server warns at start when push is off.
- The app signs for mainnet by default (public RPC); devnet stays selectable.
- Backend formatted with the repo's Prettier config; docs are excluded from the format check.
- README rewritten for Exit Alarm.
### Verified
- A Railway-style local run (no `.env`, secrets from env vars): `/health` answers on `PORT`, the database is created on the volume path, and FCM accepts the env-var credentials (it rejects only the deliberately fake device token).
- Jupiter `priceImpact` is a percent: two live BONK→USDC quotes matched the in/out USD loss (0.109% and 0.537%). `priceImpactPct` is a fraction.
- Emulator: Fake Wallet signs in on mainnet; Settings → Cluster shows Mainnet active.
- **Railway is live** at https://long-tail-seeker-production.up.railway.app (Solai set it up). `npm run e2e` against it passed: sign-in, add token, live risk card, replay with the real alert and tx. The watcher's CoinGecko stream connects there.
- Emulator against Railway: sign-in, Demo replay, the push arrived ~9 s later, and tapping it opened the incident with the tx link. Push now goes through the env-var Firebase credentials.
- Release builds default to the Railway URL; dev builds still use localhost; `EXPO_PUBLIC_API_URL` overrides both.
### Not done yet
- Real mainnet exit test (needs a real wallet holding a small token).
- The notification icon is still the template's logo.

## Session 5 (2026-12-09): app screens on the real backend
### Done
- Merged the backend into main. Built the app screens against the running local backend instead of mocks:
  - Sign-in: one wallet prompt (SIWS with the backend's nonce), session in MMKV, wallet import, FCM token registered.
  - Watch list with risk badges and coverage, add by address, token screen (incidents, risk facts, what we watch, attribution), alerts feed, exit flow (mainnet balance, Jupiter quote, wallet signs, backend submits), demo replay with run progress, sign out.
  - Tapping a push opens the token's incident timeline. Template wallet/tools screens removed.
- Backend: the token timeline includes your own replays; SIWS nonces are hex.
### Verified on the emulator (Fake Wallet, local backend)
- Sign-in → device registered → add BONK → token screen with live CoinGecko data → Demo replay → push "Replay · ⚠ Shitcoin: 100% of liquidity pulled by the developer" in the shade → tap opens the timeline with the tx link → alerts feed → sign out. Screenshots `05`–`10`.
- Exit screen's "you don't hold this token" state.
### Bugs found and fixed
- Wallets reject non-alphanumeric SIWS nonces.
- `@wallet-ui/react-native-kit` 4.4 returns the bytes of MWA's base64 text instead of decoded bytes.
### Not done yet
- Exit quote → sign → submit with real funds: needs a mainnet wallet holding a token (S4). Fake Wallet holds nothing, so the quote path is untested in the app (the backend quote was verified in session 4).
- The wallet signs in on devnet (the cluster default). Mainnet exit signing on a real wallet is untested.
- Railway deploy (S3) and setting `EXPO_PUBLIC_API_URL` for the release build.

## Session 4 (2026-12-08): backend core built
### Done
- Built the whole backend API (PRD §8): SIWS sign-in, devices, watch list (wallet import plus add by address), token risk cards, alert feed, Jupiter exit quote and execute, demo replay.
- The detector covers R1 dev sell, R2 liquidity pull and R3 whale dump. The live watcher (WebSocket trades, polled liquidity events, reserve refresh) and the replay share it.
- Tests: 33 passing, covering the detector, SIWS, store, risk and API (`cd backend && npm test`).
### Verified against live services
- Local run: sign-in, add token, risk card and replay all work. The replay produced the real alert "Shitcoin: 100% of liquidity pulled by the developer, $34k" with its tx. The watcher connected to the stream and followed 2 pools.
- Wallet import of a real holder wallet: 26 tokens in 7.8 s.
- Jupiter quote for BONK→USDC returns a route and an unsigned transaction. A wallet without the token gets `INSUFFICIENT_FUNDS`.
### Decisions
- Plain Node 26 (built-in `node:sqlite`, small `node:http` router), with no framework and no native modules.
- Dropped the R2 reserve-drop backup: it has no tx to cite. Coverage now says plainly when liquidity alerts aren't available.
### Not done yet
- Replay pushes to a real device: not run this session (the emulator was stopped). It uses the same FCM sender that was verified in session 3.
- A scenario where the developer sells *before* pulling liquidity: not found yet. Rugs seen so far are instant pulls.
- App screens (S2 second half), then Railway deploy (S3).

## Session 3 (2026-12-08): S1 spike passed
### Done
- Solai created the Firebase project `exit-alarm` (free Spark plan), claimed the CoinGecko hackathon key, and took Railway's Hobby plan.
- Added `backend/` (Node 26 running TypeScript directly) with a CoinGecko client, an FCM v1 sender and spike probes.
- App renamed to **Exit Alarm** (`com.redwing381.exitalarm`). It registers for push and creates the `exit-alerts` channel.
### S1 results (all pass)
1. **WebSocket:** the hackathon key opens `OnchainTrade`. 145 of 145 Solana trades in 40 s carried `txf` (sender) and `ty` (`b`/`s`).
2. **Liquidity events:** these return kind, USD amount, sender and tx. They cover **PumpSwap and Meteora DAMM v2 only**; other DEXes return 400. `find-rugs.ts` found real pulls, e.g. $34,277 removed 30 s after a pool was created, leaving a $1 reserve.
3. **FCM:** a push from `backend/scripts/push-test.ts` reached the emulator (`docs/screenshots/04-fcm-push.png`).
### Learned
- The key reports 500 req/min and 500k credits a month.
- `top_holders` lists the pool itself as `LP`.
- Liquidity events include $1 bot noise.
- FCM fails with `SERVICE_NOT_AVAILABLE` if the app starts before Play services is ready.
### Next
- S2: backend auth (SIWS), watch, detector R1–R3, alerts, push, replay; app screens against mocks.

## Session 2 (2026-12-08): idea picked, PRD written
### Done
- Ran kit-style ideation: researched prior art and the CoinGecko API, generated candidates, did a skeptic pass, made a shortlist. Research is in `hackathon-kit/research/long-tail-seeker-2026.md`.
- Solai picked **Exit Alarm**.
- Wrote `docs/PRD.md`, `docs/PRIZES.md` and `CLAUDE.md`. Added the kit's agents and commands.
### Verified facts worth remembering
- The Seeker track had 62 submissions on Dec 8 (44 on Dec 7).
- Webhooks are not in hackathon access. `OnchainTrade` carries `tx_from_address`.
- **Pre-spike** (GeckoTerminal public API, no key; it rate-limits hard, so allow about 7 s between calls):
  - `developer_address` was present on 10 of 10 tokens, but the developer's holding was 0% on 7 of 10.
  - So R3 (big-holder dump) is promoted to MVP, and "developer already sold out" is a warning. The PRD is updated.
### Not done yet
- S1 spike (PRD §13). It needs the CoinGecko key and a Firebase project from Solai.

## Session 1 (2026-12-07): environment and template
### Done
- Set up the Android toolchain. Scaffolded `expo-kit-wallet`. Built and ran it on the emulator. MWA connect and Sign Message work with Fake Wallet.
- Repo is public at https://github.com/redwing-381/long-tail-seeker.
### Commits
- `c1fc7d3` initial template, `87c46cd` screenshots
