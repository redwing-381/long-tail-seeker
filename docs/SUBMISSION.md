# Submission: Exit Alarm

Track: **Long Tail: Seeker Mobile Apps with CoinGecko Data**
Form: https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data (Submit Now)
Deadline: **15 Dec 2026, 23:59 UTC** (16 Dec, 05:29 IST). Re-checked against the live page on 13 Dec 2026.

**Submitted on 13 Dec 2026.**

---

## Form answers (draft)

**Project name**
Exit Alarm

**One-line pitch**
A rug-pull alarm for your phone: Exit Alarm watches the small Solana tokens in your wallet, pushes an alert the moment the developer sells or the liquidity is pulled, and lets you sell from the alert in your own wallet.

**Links**
- Repo: https://github.com/redwing-381/long-tail-seeker
- APK: https://github.com/redwing-381/long-tail-seeker/releases/latest
- Demo video: https://youtu.be/EwVxY6VKpDw (Unlisted, 2:32; recorded on the phone with Phantom, AI voice-over by Kokoro)

**Role of the CoinGecko API**
CoinGecko data is what fires every alert. The server follows CoinGecko's on-chain trade stream (WebSocket `OnchainTrade`), which carries each trade's sender, so it can tell when the token's developer wallet or a top-10 holder sells. It polls `liquidity_events` to catch liquidity being pulled. Token info supplies the developer wallet and mint and freeze authority, `top_holders` supplies the whale list, and token and pool endpoints supply price and liquidity. Wallet balances import the user's holdings. The demo replay feeds real historical trades and liquidity events of past rugs through the same detector. Every call goes through our backend, so no key ships in the APK. CoinGecko and GeckoTerminal are credited next to every block of their data.

**How it uses Solana**
- **Sign-in:** Mobile Wallet Adapter with Sign-In with Solana. One `authorize`, verified on the server, which only watches wallets proven this way.
- **Selling:** the backend builds a Jupiter swap, the app shows the quote, and MWA `signTransactions` hands it to the user's wallet. The signed transaction is sent through Jupiter. These are real mainnet sales; the app never holds keys.
- **Identity:** the app's identity is our server, which publishes Digital Asset Links tied to the APK's own signing key, so Phantom verifies the app.
- **Template:** scaffolded from the official `expo-kit-wallet` template.

**Why it only makes sense on a phone**
A rug plays out in minutes. The alarm has to reach you with the screen locked, and the exit has to be one tap from the notification, with the wallet already in your hand.

**Team X handles**
_(fill in)_

**Feedback (optional)**: see "Feedback for CoinGecko" below.

---

## Demo video script (target 2:40, hard limit 3:00)

Record on the real phone (screen recording) with **Phantom**. Speak over it, or add captions. Keep it moving, and cut any waiting.

| Time | On screen | Say |
|---|---|---|
| 0:00–0:15 | A chart of a rug (incident screen of a past rug) | "Rugs take minutes. The signs are on-chain right away: the developer sells, or liquidity is pulled. Holders usually find out later. Exit Alarm is an alarm for that, on your phone." |
| 0:15–0:40 | Open the app, then **Connect wallet and sign in**. Phantom shows the Exit Alarm name, icon and domain. Approve sign-in. | "Sign in with Mobile Wallet Adapter and Sign-In with Solana. One prompt. Phantom verifies the app against our domain." |
| 0:40–1:05 | Watch list fills from the wallet. Open one token's risk card. Point at the CoinGecko attribution. | "Your small tokens are imported from CoinGecko's wallet data. Each one gets a risk card: developer wallet and how much it still holds, mint and freeze authority, top-10 share, liquidity." |
| 1:05–1:35 | Settings → **Demo replay**. Lock the phone. The push arrives on the lock screen ("Replay"). | "The server watches CoinGecko's live trade stream and liquidity events around the clock. This replays a real past rug through the same detector, so you can see the alert arrive with the phone locked." |
| 1:35–1:55 | Tap the push. The incident opens: what happened, size, time, the Solscan link. | "Tap it and you see what happened, how big it was, and the transaction." |
| 1:55–2:30 | The replayed rug is a past token you don't hold, so go back to the Watch list, open a token you hold and tap **Exit**. The quote shows amount, impact, slippage and route. Slide to sell, approve in Phantom. "Sold" with the Solscan link. | "When it's a token you hold, the exit is right there: a Jupiter quote you see first. Slide, approve in your own wallet, and it's sold, on mainnet. Nothing is ever automatic, and the app never holds your keys." |
| 2:30–2:45 | History tab shows the sale. | "Every sale is in History with its transaction." |
| 2:45–2:55 | README or repo page, APK link | "The APK and code are on GitHub. Exit Alarm: know before the chart does." |

**Before recording:**
- [ ] Phone charged, Do Not Disturb **off** (the push must show), notification sound on.
- [ ] Phantom holds a small amount of a meme token to sell (a few cents' worth), plus SOL for the fee.
- [ ] Sign out of Exit Alarm first, so the sign-in is shown from the start.
- [ ] Hide anything personal from the status bar and notifications.
- [ ] Record with Android's screen recorder, or `adb shell screenrecord` (3-minute limit per file).
- [ ] Upload to YouTube as **Unlisted** (or Loom), check it plays in a private window, and add the link to the form and the README.

---

## Requirements check (from the live page)

| Requirement | Status | Evidence |
|---|---|---|
| Official template | ☑ | `expo-kit-wallet`, first commit `c1fc7d3` |
| Native Android app | ☑ | Expo native build; APK release v1.0.6 |
| Working wallet flow (MWA) | ☑ Phantom ⚠ Solflare | Sign-in and real sales in Phantom; Solflare signs in but blocks sales (README note) |
| CoinGecko at the core, attributed | ☑ | README "How CoinGecko API is used"; attribution next to each data block |
| Key out of the APK | ☑ | Backend proxy; key only in host env and git-ignored `.env` |
| Deployed (mainnet) | ☑ | Railway backend; mainnet sales |
| Built from 1 Dec | ☑ | Repo history starts 7 Dec |
| One project, one track | ☑ | Seeker only |
| Public repo | ☑ | |
| APK linked from README | ☑ | `releases/latest` → v1.0.6 |
| Demo video ≤ 3 min, public link | ☑ | https://youtu.be/EwVxY6VKpDw (2:32) |
| README: setup + `.env.example`, CoinGecko section, Solana Mobile section, 2–4 screenshots | ☑ | |

**Risk to state plainly:** if a judge installs the APK and uses **Solflare**, sign-in works but the sale is blocked by Solflare. The README says to use Phantom, and the replay, alerts and incident screens work with any wallet.

---

## Feedback for CoinGecko (optional field; only friction we actually hit)

1. **`liquidity_events` covers only PumpSwap and Meteora DAMM v2.** Other DEXes return 400, so liquidity-pull alerts can't run for tokens whose main pool is elsewhere (for example Raydium). Wider DEX coverage is the single change that would help this app most.
2. **`top_holders` lists the pool itself as a holder (`label: "LP"`).** We exclude it before computing holder concentration; an option to leave pools out would help.
3. **Webhooks aren't in hackathon access**, so the server holds a WebSocket and polls liquidity events instead.
4. **Small type surprises in token info:** `mint_authority` comes back as the string `"no"` rather than null, and `is_honeypot` can be `"unknown"`.

What worked well: the `OnchainTrade` stream carries the trade's sender (`tx_from_address`) and side, which made developer-sell and whale-dump detection possible in real time; 145 of 145 Solana trades in our first test carried it.
