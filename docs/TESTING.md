# Testing Exit Alarm

What is checked automatically, and the hand checks to run on a real Android phone with the release APK before the demo video and the submission.

## 1. Automatic checks (run before every merge)

| Check | Command | Covers |
|---|---|---|
| Backend unit tests | `cd backend && npm test` | detector rules, risk score, store, auth, feed paging |
| End to end against the live server | `cd backend && npm run e2e -- https://long-tail-seeker-production.up.railway.app` | a throwaway wallet signs in, adds a token, reads the risk card, runs a replay and gets an alert with a transaction |
| App types | `npx tsc --noEmit` | the whole app |
| Lint and format | `npx expo lint` and `npx prettier --check .` | |
| Server alive | `curl https://long-tail-seeker-production.up.railway.app/health` | `ok: true` and `wsConnected: true` |

## 2. Set up the phone

1. Install the APK: copy `android/app/build/outputs/apk/release/app-release.apk` to the phone and open it (allow "install unknown apps" for your file manager), or with a cable: `adb install -r app-release.apk`.
2. Install a real Solana wallet from the Play Store: **Phantom** or **Solflare** (both support Mobile Wallet Adapter). Fake Wallet only works on devnet and can't sell.
3. Put a little in the wallet: about **0.02 SOL** for fees and **$1–2 of one small token** (for example BONK, mint `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263`).
4. Make sure the phone has notifications on and isn't in battery saver.

Mark each line pass or fail, and write down anything odd (a screenshot helps).

## 3. Hand checks

### A. First run and sign-in
- [ ] The icon and splash show the alarm-ring mark on dark.
- [ ] Sign-in screen: the hero rings animate; the button reads "Connect wallet and sign in".
- [ ] Tapping it opens Phantom/Solflare; approving signs you in (progress bar walks through the four steps, a success buzz).
- [ ] Cancelling in the wallet shows a calm notice, the card shakes, and the button works again.
- [ ] Android asks to allow notifications: allow.

### B. Watch screen
- [ ] "Alarm on" with a green pulsing dot (push is set up).
- [ ] Your small tokens were imported automatically; BONK shows with a risk pill, coverage chips and your value.
- [ ] Pull down to refresh: red spinner and a soft tick.
- [ ] Add a token by pasting a mint address: success buzz, the row animates in. A wrong address shakes and buzzes.

### C. A real sale (the main feature: never tested yet)
- [ ] Open BONK → "Exit BONK" opens the Sell sheet showing your balance.
- [ ] 25% / 50% / All and SOL / USDC switch with a tick.
- [ ] "Get quote" shows "You receive about …", price impact, slippage and route.
- [ ] Slide to sell at 25%: the wallet opens and shows the transaction **before** anything is sent.
- [ ] Approve: the green check draws itself, "You're out", success buzz.
- [ ] "View transaction on Solscan" opens the swap and it shows as successful. Paste the link in `docs/PROGRESS.md`.
- [ ] Try once more and **reject** in the wallet: "Cancelled in your wallet. Nothing was sent."

### D. Replay alert and push (phone locked)
- [ ] Settings → Demo replay → Start replay, then lock the phone straight away.
- [ ] Within about 10 seconds a push arrives on the lock screen: "Replay · ⚠ Shitcoin: 100% of liquidity pulled by the developer", with the alarm icon.
- [ ] Tapping it opens the Shitcoin token with the incident outlined, a Replay pill and a Transaction link that opens Solscan.
- [ ] The Alerts tab lists it under today.

### E. Live alert (not a replay)
- [ ] Leave the app watching your tokens for a day. If any watched token's developer sells or liquidity is pulled, a push arrives **without** the Replay label. (Hard to force: this only proves itself when it happens. The replay runs the same detector.)

### F. Things going wrong
- [ ] Airplane mode, then open Alerts: "Couldn't load alerts" with Try again; turning the network back on and tapping it recovers.
- [ ] Sell sheet for a token you don't hold: "You don't hold … in this wallet", no quote button.
- [ ] Settings → Network → Devnet: the Sell sheet warns that selling needs Mainnet. Switch back to Mainnet.
- [ ] Sign out, then sign in again with the same wallet: your tokens and alerts are still there.

### G. Look and feel
- [ ] Settings → Appearance: Dark, Light and System all look right, nothing unreadable.
- [ ] Every button gives a small buzz; the sell slider gives a stronger one on release.
- [ ] Text never runs under the clock when scrolling; tab labels are not cut off.
- [ ] CoinGecko / GeckoTerminal attribution appears under every block of their data.

## 4. After a failure

Note the step letter, what you expected and what happened. Logs from a cable-connected phone: `adb logcat | grep -E "ReactNativeJS|AndroidRuntime"`. Server logs: the Railway dashboard, Deployments → View logs.
