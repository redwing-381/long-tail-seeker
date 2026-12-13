# Exit Alarm

**A rug-pull alarm for the Solana tokens on your phone.** Exit Alarm watches the small tokens in your wallet and pushes an alert the moment the developer's wallet sells or the pool's liquidity is pulled. Tap the alert to see what happened and the transaction, then sell: you see a Jupiter quote first and sign in your own wallet.

Built for the Long Tail hackathon (CoinGecko × Superteam), Seeker Mobile track.

**[Watch the demo (2:32)](https://youtu.be/EwVxY6VKpDw)** · **[Download the APK](https://github.com/redwing-381/long-tail-seeker/releases/latest)** (Android, arm64, such as the Solana Seeker) · Backend: `https://long-tail-seeker-production.up.railway.app`

> **Use Phantom to sign in and sell.** Solflare signs in, but blocks Exit Alarm's sales with "Scam site detected", a verdict from its own servers that gives no reason. Solflare sales worked in 1.0.1 and have been blocked since the app started presenting a web identity (1.0.2), while the same kind of Jupiter swap from jup.ag passes and Solflare's browser opens our site without a warning. Phantom verifies the app's identity and completes the sale. If you installed 1.0.4 or earlier, uninstall it first: since 1.0.5 the app is signed with its own key.

| Incident and risk card                              | Sell: quote first                                       | History of your sales                             |
| --------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------- |
| ![Incident](docs/screenshots/19-phone-incident.png) | ![Sell quote](docs/screenshots/20-phone-sell-quote.png) | ![History](docs/screenshots/21-phone-history.png) |

The alert in the notification shade. Even folded, the title keeps the key number in view:

![Push alert](docs/screenshots/22-phone-alert.png)

All screenshots are from a real Android phone running the release APK against the hosted backend.

## Try it in two minutes

1. Install the [APK](https://github.com/redwing-381/long-tail-seeker/releases/latest) and open Exit Alarm.
2. Tap **Connect wallet and sign in** and approve the sign-in in **Phantom**. Phantom shows the app's name, icon and verified domain.
3. Your small tokens appear on the Watch list. Tap one for its risk card, or tap **+** to watch any token by address.
4. **Settings → Demo replay.** A real past rug replays through the live detector, and a push labelled "Replay" arrives within seconds, even with the screen locked. Tap it to open the incident.
5. To sell, open a token you hold and tap **Exit**: check the quote, slide, and approve in Phantom. It's a real mainnet sale, so try it with a few cents.

## Why

Rugs happen in minutes, and the signs are on-chain at once: the developer's wallet sells, or someone pulls the pool's liquidity. Holders usually find out later, from a price chart or a group chat. An alarm only helps if it's in your pocket, so this is a phone app with a wallet in it, not a dashboard.

## What it does

1. **Sign in with your wallet.** One Mobile Wallet Adapter prompt with Sign-In with Solana. Your small tokens are imported, and the Add panel lists everything in your wallet, so watching another one is a tap. Pasting any token's address also works.
2. **A risk card per token:** the developer wallet and how much it still holds, mint and freeze authority, the top 10 holders' share, liquidity, and which alerts can run for that token.
3. **The server watches around the clock** and pushes an alert when a rule fires, even with the phone locked:

   | Rule             | Fires when                                                          | Severity                                            |
   | ---------------- | ------------------------------------------------------------------- | --------------------------------------------------- |
   | Developer sells  | A sell on a watched pool comes from the token's `developer_address` | Warn ≥ 10% of its holdings or ≥ $5k; critical ≥ 50% |
   | Liquidity pulled | A removal of ≥ 25% of the pool's reserve (and ≥ $100)               | Warn; critical ≥ 60%                                |
   | Whale dump       | A top 10 holder sells ≥ 50% of their balance within 10 minutes      | Warn; critical ≥ 90%                                |

   The thresholds are our own judgement, and the app labels risk levels and alerts as Exit Alarm's analysis.

4. **Tap the alert** to open the incident: what happened, how big, when, the transaction on Solscan, and the data source.
5. **Exit:** a Jupiter quote to USDC or SOL showing the amount, price impact, max slippage and route. The quote refreshes every 20 seconds while it's on screen, and an old one is never sent. You slide to sell, approve in your wallet, and the server submits it. Nothing is ever automatic.
6. **History:** every sale made with Exit Alarm, with what you sold, what you got, and a link to the transaction.
7. **Demo replay:** replays a real past rug through the same detector, sped up, so you can watch a real alert arrive. Replay alerts always say "Replay".

## How CoinGecko API is used

CoinGecko data is the product: without it there are no alerts. Every call goes through our backend, and the API key never ships in the app.

| What                                                                | Endpoint                                                          |
| ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Wallet import and the "In your wallet" list, held values            | `GET /onchain/wallets/{address}/balances`                         |
| Developer wallet, developer holding %, mint and freeze authority    | `GET /onchain/networks/solana/tokens/{mint}/info`                 |
| Price, liquidity, top pools                                         | `GET /onchain/networks/solana/tokens/{mint}`, `/pools/{pool}`     |
| Holder concentration, the whale list                                | `GET /onchain/networks/solana/tokens/{mint}/top_holders`          |
| Live trades with the sender's wallet (developer sells, whale dumps) | WebSocket `wss://stream.coingecko.com/v1`, channel `OnchainTrade` |
| Liquidity removals                                                  | `GET /onchain/networks/solana/pools/{pool}/liquidity_events`      |
| Demo replay of past rugs                                            | `/pools/{pool}/trades/range` and `liquidity_events`               |

Attribution ("Data provided by CoinGecko" / "On-chain data provided by GeckoTerminal") is linked next to every block of their data in the app.

**Honest limits:**

- `liquidity_events` covers PumpSwap and Meteora DAMM v2 pools. For pools on other DEXes, the token card says liquidity alerts aren't available rather than guessing.
- If a token's developer wallet is unknown, the developer-sell rule is off for it, and the card says so.

## How Solana Mobile is used

- **Template:** scaffolded with `npx solana-mobile create` from the official `expo-kit-wallet` template (Expo, `@solana/kit`, `@wallet-ui/react-native-kit`).
- **Mobile Wallet Adapter for sign-in:** one `authorize` with a Sign-In with Solana payload. The backend verifies the signature and only watches wallets proven this way.
- **Mobile Wallet Adapter for selling:** the backend builds the swap with Jupiter, the app shows the quote, then `signTransactions` hands it to the wallet. The wallet shows the transaction, you approve it, and the signed transaction goes back to the backend to submit. Selling uses your own wallet's keys; the app never holds any.
- **A wallet-recognisable identity:** the MWA identity is our server, `long-tail-seeker-production.up.railway.app`, with the app's icon and a home page. It publishes Digital Asset Links (`/.well-known/assetlinks.json`, sent as exactly `application/json`, which Solana Mobile's verifier requires) tying the domain to the Android app's own signing key; Google's Digital Asset Links checker confirms the link. The Sign-In with Solana domain matches it.
- **Tested with real wallets:** Phantom and Solflare on a physical Android phone (Xiaomi, HyperOS), including real mainnet sales of BONK and BOME. Since 12 Dec Solflare blocks sales as a "scam site" (see above); Phantom signs in, verifies the app and sells. Phantom adds its own guard instructions when it signs, so the server gives each order compute-unit headroom (`backend/src/compute-budget.ts`). Android's background network limits on that phone are handled: after the wallet returns, the app waits until it's in front before calling the server.

## What's real and what's replay

- **Real:** sign-in, holdings, risk cards, the live watcher (trade stream and liquidity events), push delivery, the incident screen, History, and the exit swap (real mainnet transactions through Jupiter).
- **Replay:** the demo replays real historical trades and liquidity events of past rugs. The data is real and the detector is the same; only the timing is replayed. Every replayed alert says "Replay".

## Architecture

```
Android app (Expo)                        Backend (Node + TypeScript, Railway)          External
┌─────────────────────────────┐  HTTPS   ┌──────────────────────────────────┐        ┌────────────────┐
│ MWA + Sign-In with Solana    │────────▶│ API: session, watch, alerts, exit │──────▶│ CoinGecko API  │
│ Watch list, risk cards       │         │ CoinGecko proxy (key stays here)  │  WS    │ (REST + stream)│
│ Incidents, History           │◀────────│ Watcher → detector → alerts       │◀──────│                │
│ Exit: quote → wallet signs   │         │ Replay runner (same detector)     │──────▶ Jupiter Swap API
│ Push receiver                │◀─ push ─│ FCM sender, SQLite store          │──────▶ Firebase FCM
└─────────────────────────────┘         └──────────────────────────────────┘
```

- `src/`: the Android app (Expo 58, React Native, Expo Router, `@solana/kit`, `@wallet-ui/react-native-kit`).
- `backend/`: the server. Plain Node running TypeScript directly, built-in `node:sqlite`, no framework.
- API contract: [`docs/PRD.md` §8](docs/PRD.md). Full spec and decisions: [`docs/PRD.md`](docs/PRD.md). Build log: [`docs/PROGRESS.md`](docs/PROGRESS.md). Test plan: [`docs/TESTING.md`](docs/TESTING.md).

## Security

- The CoinGecko key and the Firebase service account live only on the server: environment variables on the host, and a git-ignored `backend/.env` locally. They're never in the APK, git or logs.
- The backend only watches wallets proven with a Sign-In with Solana signature, and binds watches to that session.
- The app never signs anything you haven't seen: every exit shows the quote first, and you approve it in your wallet. A quote can only be executed by the wallet it was made for.
- Authenticated routes are rate-limited per session to protect the API quota.

## Run it yourself

**Backend** (Node 26)

```bash
cd backend
cp .env.example .env   # add your CoinGecko API key and a Firebase service account
npm install
npm test               # 68 tests
npm run dev            # http://localhost:8787
```

`npm run e2e -- http://localhost:8787` then drives a throwaway wallet through sign-in, adding a token and a demo replay against the running server.

**App** (an Android development build, not Expo Go)

```bash
npm install
npm run android
```

- The app talks to `EXPO_PUBLIC_API_URL` (default `http://localhost:8787` in development). With an emulator, run `adb reverse tcp:8787 tcp:8787` so it reaches your local server. Release builds use the hosted backend.
- Push needs your own Firebase project: put its `google-services.json` in the project root (it's git-ignored).
- The wallet signs for mainnet by default, since selling is a mainnet transaction. Devnet can be chosen in Settings.

## License

Apache 2.0. See [LICENSE](LICENSE).
