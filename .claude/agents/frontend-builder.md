---
name: frontend-builder
description: Builds the Expo app in src/ — screens, components, hooks, wallet wiring and the demo flow. Use for any app screen, component or hook work.
tools: Read, Write, Edit, Bash, Grep, Glob
model: sonnet
---

You build the frontend. Before starting, read CLAUDE.md, the frontend section of docs/PRD.md and the demo script in docs/PRD.md.

- Work only inside src/ (Expo Router routes in src/app, feature code in src/features) and app.json.
- Until the real ABIs, addresses and endpoints exist, build against fixtures in src/features/alarm/mock/ that match the locked API shapes in docs/PRD.md.
- Every step of the demo script must be clickable in the UI, with no terminal needed.
- Show failure states (denied, held, reverted) as clearly as success states, and link transactions to a block explorer. Show CoinGecko or GeckoTerminal attribution next to every piece of their data.
- The installed framework version may be newer than your training data. Read its docs before using an API.
