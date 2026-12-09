// Runs a replay scenario through the detector without sending pushes.
// Usage: npm run dry-run -- <scenarioId>   (or: -- <mint> <pool> <fromISO> <toISO>)
import { dryRun } from '../src/replay.ts'
import { SCENARIOS, type Scenario } from '../src/scenarios.ts'

const args = process.argv.slice(2)
const s: Scenario | undefined =
  args.length >= 4
    ? { id: 'adhoc', title: 'adhoc', summary: '', mint: args[0], pool: args[1], from: args[2], to: args[3] }
    : SCENARIOS.find((x) => x.id === (args[0] ?? SCENARIOS[0].id))
if (!s) {
  console.error('Unknown scenario. Known:', SCENARIOS.map((x) => x.id).join(', '))
  process.exit(1)
}
const { events, incidents } = await dryRun(s)
console.log(`${s.id}: ${events} events (sells + liquidity changes) → ${incidents.length} incidents`)
for (const i of incidents)
  console.log(`  ${i.at} ${i.rule} ${i.severity} ${i.title} | ${i.body} | tx ${i.txSignature.slice(0, 12)}…`)
