import { Card } from 'heroui-native/card'
import { Chip } from 'heroui-native/chip'
import { Linking, Pressable, Text, View } from 'react-native'

import type { Incident } from '@/features/api/data-access/api-types'
import { SeverityDot } from '@/features/shell/ui/shell-ui-severity-dot'
import { fmtDateTime, solscanTx, timeAgo } from '@/features/shell/util/format'

const RULE_LABEL = {
  DEV_SELL: 'Developer sold',
  LP_REMOVE: 'Liquidity pulled',
  WHALE_DUMP: 'Big holder dumped',
} as const

// One incident. Every incident links its transaction and names its data source (rule 4);
// replays are always labelled (rule 5).
export function TokenUiIncident({ highlighted, incident }: { highlighted?: boolean; incident: Incident }) {
  const critical = incident.severity === 'critical'
  return (
    <Card className="gap-2 p-4" style={highlighted ? { borderColor: '#EF4444', borderWidth: 2 } : undefined}>
      <View className="flex-row flex-wrap items-center gap-2">
        <SeverityDot critical={critical} />
        <Text className="text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
          {RULE_LABEL[incident.rule]} · {critical ? 'Critical' : 'Warning'}
        </Text>
        {incident.replay ? (
          <Chip color="accent" size="sm" variant="soft">
            Replay
          </Chip>
        ) : null}
      </View>
      <Text className="text-base font-semibold text-neutral-900 dark:text-white">{incident.title}</Text>
      <Text className="text-sm leading-5 text-neutral-700 dark:text-neutral-300">{incident.body}</Text>
      <View className="flex-row items-center justify-between pt-1">
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">
          {fmtDateTime(incident.at)}
          {incident.replay ? '' : ` · ${timeAgo(incident.at)}`}
        </Text>
        <Pressable
          accessibilityRole="link"
          hitSlop={8}
          onPress={() => void Linking.openURL(solscanTx(incident.txSignature))}
        >
          <Text className="text-xs font-medium text-blue-600 dark:text-blue-400">View transaction</Text>
        </Pressable>
      </View>
      <Text className="text-xs text-neutral-500 dark:text-neutral-400">{incident.source}</Text>
    </Card>
  )
}
