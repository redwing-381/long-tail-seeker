# Progress log

One entry per work session, newest first.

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
