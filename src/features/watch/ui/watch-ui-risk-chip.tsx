import type { RiskLevel } from '@/features/api/data-access/api-types'
import { Pill } from '@/features/ui/surface'

const TONE = { high: 'danger', low: 'safe', medium: 'warn' } as const
const LABEL = { high: 'High risk', low: 'Low risk', medium: 'Medium risk' } as const

export function WatchUiRiskChip({ level }: { level: RiskLevel }) {
  return <Pill label={LABEL[level]} tone={TONE[level]} />
}
