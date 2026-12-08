# Progress log

One entry per work session, newest first.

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
