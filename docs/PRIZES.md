# Prize requirements → evidence

Copied from the track page on 2026-12-08: https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data
Re-check the page before submitting, because listings change. Run `/prize-check` at every sync point.

---

## CoinGecko x Solana Mobile: Long Tail, Seeker Mobile Apps
**Prizes:**
- 1st: $3,000 USDC + 3 Seekers + 1-year Analyst plan
- 2nd: $2,000 + 2 Seekers + 1-year Analyst plan
- 3rd: $1,250 + 1 Seeker + 1-year Analyst plan
- 4th and 5th: 1 Seeker + 6-month Analyst plan each

**Deadline:** 15 Dec 2026, 23:59 UTC.

### Requirements (copied from the page)
| # | Requirement | How we meet it | Demo step | Evidence | Status |
|---|---|---|---|---|---|
| 1 | "Start from an official template. Scaffold your app with npx solana-mobile@latest create and pick a template" | Scaffolded from `gh:solana-mobile/templates/mobile/expo-kit-wallet` | — | commit `c1fc7d3` | ☑ |
| 2 | "Native Android app. Expo, React Native or Kotlin… Wrapped web apps are not accepted" | Expo dev-client native build | APK install | `android/` build, APK release | ☐ |
| 3 | "Working wallet flow. The app must connect and sign through Mobile Wallet Adapter or Seeker Connect." | MWA connect + SIWS + exit swap signing | 0:15, 1:50 | | ☐ |
| 4 | "Coingecko API at the core… attributed wherever it is shown, following the attribution guide." | Holdings, risk profile, live trades, liquidity events (PRD §7.1); attribution next to each data block | 0:35–1:25 | | ☐ |
| 5 | "Keep your API key out of the APK… Call Coingecko through a small proxy or backend you control… never commit a key to the repo." | `backend/` proxy; key only in `backend/.env` (git-ignored) | 2:20 | | ☐ |
| 6 | "Deployed. The app works against devnet or mainnet." | Mainnet data and exit; hosted backend | | | ☐ |
| 7 | Projects must be built during the hackathon (from 1 Dec) | Repo history starts 7 Dec | — | `git log` | ☑ |
| 8 | "One project, one track." | Seeker Mobile only | — | | ☑ |

### What judges look for
- [ ] **Usefulness:** "a real problem for a specific user. Would someone use it next week?"
- [ ] **CoinGecko data at work:** "the data drives the product, and it's used well."
- [ ] **Execution:** "Judges install the APK and run the connect and sign flow themselves."
- [ ] **Solana integration:** "meaningful use of Solana through Mobile Wallet Adapter or Seeker Connect."
- [ ] **Design and demo:** "clear mobile UX and a clear 3-minute story."
- [ ] **Track lens:** "does it only make sense on a phone, and does the wallet flow work when a judge installs the APK?"

**Bonus points:**
- [ ] SKR
- [ ] Seeker Genesis Token (the "verified" badge comes from the template)
- [ ] "a project that is ready to submit to the dApp Store"

### Not considered for prizes (check before submitting)
- [ ] Web apps, PWAs or wrapped web apps
- [ ] Wallet flow doesn't work when judges install the APK
- [ ] Claimed integrations that aren't in the code
- [ ] "A template with a new skin and little else"
- [ ] Slides, mock-ups or a concept video without a working build
- [ ] Leaked API keys, fabricated results, or one project entered in several tracks

### What to submit
- [ ] Public GitHub repo (https://github.com/redwing-381/long-tail-seeker)
- [ ] Installable APK, linked from the README (a GitHub release works)
- [x] Demo video, up to 3 minutes (YouTube, Loom or X), viewable by anyone with the link, showing the wallet flow: https://youtu.be/EwVxY6VKpDw
- [ ] README with:
  - setup steps and `.env.example` (no real keys)
  - "How Coingecko API is used"
  - "How Solana Mobile is used"
  - 2–4 screenshots or GIFs
- [ ] Coingecko data attributed wherever it's shown
- [ ] **Submission form:** project name and one-line pitch, role of the Coingecko API, how it uses Solana, team X handles, optional feedback
