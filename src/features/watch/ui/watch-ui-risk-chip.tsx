import { Chip } from 'heroui-native/chip'

import type { RiskLevel } from '@/features/api/data-access/api-types'

const COLOR = { high: 'danger', low: 'success', medium: 'warning' } as const
const LABEL = { high: 'High risk', low: 'Low risk', medium: 'Medium risk' } as const

export function WatchUiRiskChip({ level }: { level: RiskLevel }) {
  return (
    <Chip color={COLOR[level]} size="sm" variant="soft">
      {LABEL[level]}
    </Chip>
  )
}
