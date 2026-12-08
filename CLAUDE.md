# Exit Alarm: project memory

## What this is
A Seeker (Android) app that watches the long-tail Solana tokens in your wallet and pushes an alert when the developer wallet sells or liquidity is pulled, with a one-tap exit signed through Mobile Wallet Adapter. Built for the Long Tail hackathon (CoinGecko x Superteam), Seeker Mobile track, deadline **15 Dec 2026, 23:59 UTC**.
- Full spec: `docs/PRD.md` (the source of truth).
- Prize requirements: `docs/PRIZES.md`.
- Session log: `docs/PROGRESS.md`.
Read the relevant PRD section before touching a module.

## Stack
- `src/`: the Expo app (Expo 58, RN 0.88, Expo Router; routes in `src/app`, features in `src/features`). From the official `expo-kit-wallet` template: `@solana/kit`, `@wallet-ui/react-native-kit` (MWA), HeroUI Native, Uniwind. It's a dev-client build, not Expo Go.
- `backend/`: Node + TypeScript service (to be created). It holds the CoinGecko proxy, the watcher and detector, FCM push, the replay runner, and SQLite.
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
- Webhooks are **not** part of hackathon access.
- Attribution: "Data provided by CoinGecko" / "On-chain data provided by GeckoTerminal", linked.
- The template's `.skr` and Genesis Token lookups always read mainnet through the public RPC.
- Versions change fast. Read the installed package's docs in `node_modules/` before using an API.

## Local dev on this Mac (8 GB RAM)
- Bash tool shells don't load `~/.zshrc`. Export these in each command:
  - `JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home`
  - `ANDROID_HOME=$HOME/Library/Android/sdk`
  - add `platform-tools` to `PATH`
- **Never run a Gradle build and the emulator at the same time.** That crashed the emulator once. Run `cd android && ./gradlew --stop` after builds.
- The emulator is `Medium_Phone_API_37.0`, with Fake Wallet installed.
- Run loop:
  1. `adb reverse tcp:8081 tcp:8081`
  2. `npx expo start --dev-client`
  3. Open the deep link `long-tail-seeker://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081`
  - Deny the "nearby devices" prompt; it isn't needed.
- macOS has no `timeout` command. Use polling loops.

## Verified patterns (only code seen working)
- MWA connect, devnet balance and Sign Message work against Fake Wallet (2026-12-07). Screenshots are in `docs/screenshots/`.

## Error → fix log
| Error / symptom | Cause | Fix |
|---|---|---|
| `adb install`: "Can't find service: package" | The emulator's system_server died from Mac memory pressure during the Gradle build | `./gradlew --stop`, then `adb emu kill`, then cold-boot with `-no-snapshot-load` |
| `brew install --cask zulu@17` fails asking for sudo | The cask needs a password | Use the `brew install openjdk@17` formula |

## Decided: do not revisit
- The idea is Exit Alarm, chosen over a receipt-to-stocks app and a "check from anywhere" app (2026-12-08). "Check from anywhere" is stretch goal 1.
- Push uses FCM directly, not the Expo push service.

## Conventions
- One logical change per commit. Judges read the history. Messages are imperative.
- Nothing is done until tests and `tsc --noEmit` pass.
- Build the app against mocks that match PRD §8. Remove the mocks before the final build, and say in the README what's real and what's replay.
- Blocked for more than 30 minutes? Take the fallback in PRD §13 and note it in `docs/PROGRESS.md`.
