import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { View } from 'react-native'

import type { Alert } from '@/features/api/data-access/api-types'
import { alertHeadline, fmtDateTime, timeAgo } from '@/features/shell/util/format'
import { useNow } from '@/features/shell/util/use-now'
import { RULE } from '@/features/token/ui/token-ui-incident'
import { PressableScale } from '@/features/ui/pressable-scale'
import { Pill } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'

export function AlertsUiRow({ alert }: { alert: Alert }) {
  const now = useNow()
  const router = useRouter()
  const p = usePalette()
  const critical = alert.severity === 'critical'
  const rule = RULE[alert.rule]
  return (
    <PressableScale
      accessibilityHint="Opens the incident"
      accessibilityLabel={`${critical ? 'Critical' : 'Warning'}${alert.replay ? ', replay' : ''}: ${alertHeadline(alert.title)}`}
      accessibilityRole="button"
      onPress={() => router.push({ params: { incident: alert.id, mint: alert.mint }, pathname: '/token/[mint]' })}
      scaleTo={0.98}
      style={{
        backgroundColor: p.surface,
        borderColor: p.border,
        borderRadius: radius.lg,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 14,
        padding: 14,
      }}
    >
      <View
        style={{
          alignItems: 'center',
          backgroundColor: critical ? p.brandSoft : p.warnSoft,
          borderRadius: 20,
          height: 40,
          justifyContent: 'center',
          width: 40,
        }}
      >
        <Ionicons color={critical ? p.brand : p.warn} name={rule.icon} size={19} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <Txt style={{ color: critical ? p.brandInk : p.warn }} variant="overline">
            {alert.symbol} · {rule.label}
          </Txt>
          {alert.replay ? <Pill icon="play-back" label="Replay" tone="info" /> : null}
        </View>
        <Txt numberOfLines={2} variant="bodyStrong">
          {alertHeadline(alert.title)}
        </Txt>
        <Txt numberOfLines={2} tone="muted" variant="caption">
          {alert.body}
        </Txt>
        <Txt tone="faint" variant="caption">
          {alert.replay ? `Replayed event from ${fmtDateTime(alert.at)}` : timeAgo(alert.at, now)}
        </Txt>
      </View>
    </PressableScale>
  )
}
