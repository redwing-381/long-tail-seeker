import Ionicons from '@expo/vector-icons/Ionicons'
import { ActivityIndicator, View } from 'react-native'

import { PressableScale } from '@/features/ui/pressable-scale'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'
import { WatchUiTokenAvatar } from '@/features/watch/ui/watch-ui-token-avatar'

export type PickRowToken = {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  watched: boolean
}

// One token in the Add panel's lists (wallet, popular, search): tap to watch it.
export function WatchUiTokenPickRow({
  adding,
  caption,
  captionTone = 'muted',
  onAdd,
  token,
}: {
  adding: boolean
  caption: string
  captionTone?: 'muted' | 'warn'
  onAdd: () => void
  token: PickRowToken
}) {
  const p = usePalette()
  const label = token.symbol || token.name || `${token.mint.slice(0, 4)}…`
  return (
    <PressableScale
      accessibilityHint={token.watched ? undefined : 'Watches this token for developer sells and liquidity pulls'}
      accessibilityLabel={`${label}, ${caption}, ${token.watched ? 'watching' : 'watch'}`}
      accessibilityRole="button"
      accessibilityState={{ busy: adding, disabled: token.watched }}
      disabled={token.watched || adding}
      feedback="tap"
      onPress={onAdd}
      scaleTo={0.98}
      style={{ alignItems: 'center', flexDirection: 'row', gap: 12, minHeight: 52, paddingVertical: 6 }}
    >
      <WatchUiTokenAvatar imageUrl={token.imageUrl} size={36} symbol={label} />
      <View style={{ flex: 1, gap: 1 }}>
        <Txt numberOfLines={1} variant="bodyStrong">
          {label}
          {token.name && token.name !== label ? (
            <Txt tone="muted" variant="body">
              {`  ${token.name}`}
            </Txt>
          ) : null}
        </Txt>
        <Txt numberOfLines={1} numeric tone={captionTone} variant="caption">
          {caption}
        </Txt>
      </View>
      {token.watched ? (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}>
          <Ionicons color={p.safe} name="checkmark-circle" size={18} />
          <Txt tone="muted" variant="label">
            Watching
          </Txt>
        </View>
      ) : (
        <View
          style={{
            alignItems: 'center',
            backgroundColor: p.surfaceAlt,
            borderRadius: radius.pill,
            flexDirection: 'row',
            gap: 4,
            minHeight: 34,
            paddingHorizontal: 12,
          }}
        >
          {adding ? <ActivityIndicator color={p.ink} size="small" /> : <Ionicons color={p.ink} name="add" size={16} />}
          <Txt variant="label">Watch</Txt>
        </View>
      )}
    </PressableScale>
  )
}
