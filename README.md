# Exit Alarm

**A rug-pull alarm for the Solana tokens on your phone.** Exit Alarm watches the small tokens in your wallet and pushes an alert to your Seeker the moment the developer wallet sells or the pool's liquidity is pulled. Tap the alert to see what happened, with the transaction, then sell in one tap: you see the quote first and sign with your own wallet.

Built for the Long Tail hackathon (CoinGecko x Superteam), Seeker Mobile track.

| Sign in                                     | Watch list                                        | Token risk                                        | Alert on a locked phone                      | Incident                                               |
| ------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------ |
| ![Sign in](docs/screenshots/05-sign-in.png) | ![Watch list](docs/screenshots/06-watch-list.png) | ![Token risk](docs/screenshots/07-token-risk.png) | ![Push](docs/screenshots/08-replay-push.png) | ![Incident](docs/screenshots/09-incident-timeline.png) |

## Why

Rugs happen in minutes, and the signs are onchain right away: the developer's wallet sells, or someone removes the pool's liquidity. Holders usually find out later from a price chart or a group chat. An alarm only helps if it's in your pocket, so this is a phone app, not a dashboard.

## What it does

1. **Sign in with your wallet** (Mobile Wallet Adapter + Sign-In with Solana, one prompt). Your holdings are imported automatically; you can also add any token by address.
2. **Risk card per token:** developer wallet and how much it still holds, mint/freeze authority, top-10 holder share, liquidity, and which alerts can run for that token.
3. **The server watches around the clock** and pushes an alert when a rule fires, even when the phone is locked:

   | Rule             | Fires when                                                          | Severity                                            |
   | ---------------- | ------------------------------------------------------------------- | --------------------------------------------------- |
   | Developer sells  | A sell on a watched pool comes from the token's `developer_address` | Warn ≥ 10% of its holdings or ≥ $5k; critical ≥ 50% |
   | Liquidity pulled | A removal of ≥ 25% of the pool's reserve                            | Critical ≥ 60%                                      |
   | Whale dump       | A top-10 holder sells ≥ 50% of their balance within 10 minutes      | Warn; critical ≥ 90%                                |

   The thresholds are our own judgement, and the app labels the risk level as Exit Alarm's analysis.

4. **Tap the alert** to open the incident: what happened, how big, when, the transaction on Solscan, and the data source.
5. **Exit now:** a Jupiter quote to SOL or USDC (amount, price impact, route), then your wallet signs and the server submits. Never automatic.
6. **Demo replay:** replays a real past rug through the same detector at speed, so you can see a real alert arrive. Replay alerts are always labelled "Replay".

## How it uses CoinGecko

CoinGecko data is the product: without it there are no alerts. All calls go through our server; the API key never ships in the app.

| What                                                          | Endpoint                                                          |
| ------------------------------------------------------------- | ----------------------------------------------------------------- |
| Wallet holdings import                                        | `GET /onchain/wallets/{address}/balances`                         |
| Developer wallet, holding %, mint/freeze authority            | `GET /onchain/networks/solana/tokens/{mint}/info`                 |
| Price, liquidity, top pools                                   | `GET /onchain/networks/solana/tokens/{mint}`, `/pools/{pool}`     |
| Holder concentration, whale list                              | `GET /onchain/networks/solana/tokens/{mint}/top_holders`          |
| Live trades with the sender's wallet (dev sells, whale dumps) | WebSocket `wss://stream.coingecko.com/v1`, channel `OnchainTrade` |
| Liquidity removals                                            | `GET /onchain/networks/solana/pools/{pool}/liquidity_events`      |
| Demo replay of past rugs                                      | `/pools/{pool}/trades/range` and `liquidity_events`               |

Attribution ("Data provided by CoinGecko" / "On-chain data provided by GeckoTerminal") is linked next to every block of their data in the app.

**Honest limits:**

- `liquidity_events` covers PumpSwap and Meteora DAMM v2 pools. For pools on other DEXes, the token card says liquidity alerts aren't available rather than guessing.
- If a token's developer wallet is unknown, the developer-sell rule is off for it and the card says so.

## What's real and what's replay

- **Real:** sign-in, holdings, risk cards, the live watcher (trade stream and liquidity events), push delivery, the incident screen, and the exit swap (real mainnet transactions through Jupiter).
- **Replay:** the demo replays real historical trades and liquidity events of past rugs. The data is real and the detector is the same; only the timing is replayed. Every replay alert says "Replay".

## Architecture

```
Seeker (Expo app)                         Server (Node + TypeScript, Railway)          External
┌─────────────────────────────┐  HTTPS   ┌──────────────────────────────────┐        ┌────────────────┐
│ MWA + Sign-In with Solana    │────────▶│ API: session, watch, alerts, exit │──────▶│ CoinGecko API  │
│ Watch list, risk cards       │         │ CoinGecko proxy (key stays here)  │  WS    │ (REST + stream)│
│ Incident timeline            │◀────────│ Watcher → detector → alerts       │◀──────│                │
│ Exit: quote → wallet signs   │         │ Replay runner (same detector)     │──────▶ Jupiter Swap API
│ Push receiver                │◀─ push ─│ FCM sender, SQLite store          │──────▶ Firebase FCM
└─────────────────────────────┘         └──────────────────────────────────┘
```

- `src/`: the Android app (Expo 58, React Native, Expo Router, `@solana/kit`, `@wallet-ui/react-native-kit`, HeroUI Native).
- `backend/`: the server. Plain Node running TypeScript directly, built-in `node:sqlite`, no framework.
- API contract: [`docs/PRD.md` §8](docs/PRD.md). Full spec and decisions: [`docs/PRD.md`](docs/PRD.md). Build log: [`docs/PROGRESS.md`](docs/PROGRESS.md).

## Security

- The CoinGecko key and the Firebase service account live only on the server (environment variables on the host, a git-ignored `backend/.env` locally). They're never in the APK, git or logs.
- The server only watches wallets proven with a Sign-In with Solana signature; watches are bound to that session.
- The app never signs anything you haven't seen: every exit shows the quote first, and you approve it in your wallet.
- Authenticated routes are rate-limited per session to protect the API quota.

## Run it yourself

**Server**

```bash
cd backend
cp .env.example .env   # add your CoinGecko key and Firebase service account
npm install
npm test
npm run dev            # http://localhost:8787
```

**App** (Android development build, not Expo Go)

```bash
npm install
npm run android
```

- The app talks to `EXPO_PUBLIC_API_URL` (default `http://localhost:8787`). With an emulator, run `adb reverse tcp:8787 tcp:8787` so it reaches your local server.
- Push needs your own Firebase project: put its `google-services.json` in the project root.
- The wallet signs for mainnet by default (selling is a mainnet transaction). Devnet is selectable in Settings.

## License

Apache 2.0. See [LICENSE](LICENSE).
