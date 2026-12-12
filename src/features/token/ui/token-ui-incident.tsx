import Ionicons from '@expo/vector-icons/Ionicons'
import { Linking, View } from 'react-native'
import Animated from 'react-native-reanimated'

import type { Incident } from '@/features/api/data-access/api-types'
import { alertHeadline, fmtDateTime, solscanTx, timeAgo } from '@/features/shell/util/format'
import { useNow } from '@/features/shell/util/use-now'
import { haptic } from '@/features/ui/haptics'
import { useFlash } from '@/features/ui/motion'
import { PressableScale } from '@/features/ui/pressable-scale'
import { Pill } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'

export const RULE = {
  DEV_SELL: { icon: 'person' as const, label: 'Developer sold' },
  LP_REMOVE: { icon: 'water' as const, label: 'Liquidity pulled' },
  WHALE_DUMP: { icon: 'people' as const, label: 'Big holder dumped' },
}

// One incident on the timeline. Every incident links its transaction and names its data
// source (rule 4); replays are always labelled (rule 5).
export function TokenUiIncident({
  highlighted,
  incident,
  last,
}: {
  highlighted?: boolean
  incident: Incident
  last?: boolean
}) {
  const now = useNow()
  const p = usePalette()
  const critical = incident.severity === 'critical'
  const color = critical ? p.brand : p.warn
  const flash = useFlash(!!highlighted)
  const rule = RULE[incident.rule]

  return (
    <View style={{ flexDirection: 'row', gap: 14 }}>
      <View style={{ alignItems: 'center', width: 32 }}>
        <View
          style={{
            alignItems: 'center',
            backgroundColor: critical ? p.brandSoft : p.warnSoft,
            borderRadius: 16,
            height: 32,
            justifyContent: 'center',
            width: 32,
          }}
        >
          <Ionicons color={color} name={rule.icon} size={16} />
        </View>
        {last ? null : <View style={{ backgroundColor: p.border, flex: 1, marginVertical: 4, width: 2 }} />}
      </View>

      <View style={{ flex: 1, paddingBottom: last ? 0 : 18 }}>
        <View
          style={{
            backgroundColor: p.surface,
            borderColor: p.border,
            borderRadius: radius.lg,
            borderWidth: 1,
            gap: 8,
            padding: 16,
          }}
        >
          {highlighted ? (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  borderColor: color,
                  borderRadius: radius.lg,
                  borderWidth: 2,
                  bottom: -1,
                  left: -1,
                  position: 'absolute',
                  right: -1,
                  top: -1,
                },
                flash,
              ]}
            />
          ) : null}
          <View style={{ alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Txt style={{ color }} variant="overline">
              {rule.label} · {critical ? 'Critical' : 'Warning'}
            </Txt>
            {incident.replay ? <Pill icon="play-back" label="Replay" tone="info" /> : null}
          </View>
          <Txt variant="headline">{alertHeadline(incident.title)}</Txt>
          <Txt tone="soft">{incident.body}</Txt>
          <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 }}>
            <Txt tone="faint" variant="caption">
              {fmtDateTime(incident.at)}
              {incident.replay ? '' : ` · ${timeAgo(incident.at, now)}`}
            </Txt>
            <PressableScale
              accessibilityLabel="View transaction on Solscan"
              accessibilityRole="link"
              feedback="none"
              hitSlop={10}
              onPress={() => {
                haptic.tap()
                void Linking.openURL(solscanTx(incident.txSignature))
              }}
              scaleTo={0.94}
              style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}
            >
              <Txt tone="info" variant="label">
                Transaction
              </Txt>
              <Ionicons color={p.info} name="open-outline" size={14} />
            </PressableScale>
          </View>
          <Txt tone="faint" variant="caption">
            {incident.source}
          </Txt>
        </View>
      </View>
    </View>
  )
}
