import Ionicons from '@expo/vector-icons/Ionicons'
import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import Animated from 'react-native-reanimated'

import { useAddToken } from '@/features/watch/data-access/use-watch'
import { Button } from '@/features/ui/button'
import { haptic } from '@/features/ui/haptics'
import { useShake } from '@/features/ui/motion'
import { PressableScale } from '@/features/ui/pressable-scale'
import { Card, Divider } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'
import { WatchUiWalletPicker } from '@/features/watch/ui/watch-ui-wallet-picker'
import { friendlyError } from '@/features/wallet/util/format-error'

const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function WatchUiAddToken({ onAdded }: { onAdded?: () => void }) {
  const p = usePalette()
  const [mint, setMint] = useState('')
  const [focused, setFocused] = useState(false)
  const add = useAddToken()
  const { shake, style: shakeStyle } = useShake()
  const value = mint.trim()
  const valid = ADDRESS_RE.test(value)
  const showFormatHint = value.length > 0 && !valid

  async function paste() {
    const text = (await Clipboard.getStringAsync().catch(() => '')).trim()
    if (text) {
      haptic.select()
      setMint(text)
      add.reset()
    }
  }

  function submit() {
    add.mutate(value, {
      onError: () => {
        haptic.error()
        shake()
      },
      onSuccess: () => {
        haptic.success()
        setMint('')
        onAdded?.()
      },
    })
  }

  return (
    <Animated.View style={shakeStyle}>
      <Card>
        <View style={{ gap: 2 }}>
          <Txt variant="headline">Watch a token</Txt>
          <Txt tone="muted" variant="caption">
            Tap a token you hold, or paste any token’s address. We’ll check it has a trading pool.
          </Txt>
        </View>
        <WatchUiWalletPicker onAdded={onAdded} />
        <Divider />
        <Txt tone="muted" variant="overline">
          Or paste an address
        </Txt>
        <View
          style={{
            alignItems: 'center',
            backgroundColor: p.surfaceAlt,
            borderColor: add.error ? p.brand : focused ? p.ink : 'transparent',
            borderRadius: radius.md,
            borderWidth: 1.5,
            flexDirection: 'row',
            paddingLeft: 14,
            paddingRight: 6,
          }}
        >
          <TextInput
            accessibilityLabel="Token address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!add.isPending}
            onBlur={() => setFocused(false)}
            onChangeText={(t) => {
              setMint(t)
              add.reset()
            }}
            onFocus={() => setFocused(true)}
            onSubmitEditing={() => valid && submit()}
            placeholder="Token address"
            placeholderTextColor={p.faint}
            returnKeyType="done"
            style={{ color: p.ink, flex: 1, fontSize: 15, minHeight: 50 }}
            value={mint}
          />
          {mint ? (
            <PressableScale
              accessibilityLabel="Clear address"
              accessibilityRole="button"
              feedback="none"
              hitSlop={8}
              onPress={() => setMint('')}
              scaleTo={0.85}
            >
              <Ionicons color={p.faint} name="close-circle" size={20} />
            </PressableScale>
          ) : (
            <PressableScale
              accessibilityLabel="Paste address"
              accessibilityRole="button"
              feedback="none"
              onPress={() => void paste()}
              scaleTo={0.92}
              style={{
                backgroundColor: p.surface,
                borderRadius: radius.pill,
                paddingHorizontal: 14,
                paddingVertical: 8,
              }}
            >
              <Txt variant="label">Paste</Txt>
            </PressableScale>
          )}
        </View>
        {add.error ? (
          <Txt tone="brand" variant="caption">
            {friendlyError(add.error)}
          </Txt>
        ) : showFormatHint ? (
          <Txt tone="faint" variant="caption">
            A Solana address is 32 to 44 letters and numbers.
          </Txt>
        ) : null}
        <Button
          disabled={!valid}
          icon="eye"
          label={add.isPending ? 'Checking token…' : 'Watch token'}
          loading={add.isPending}
          onPress={submit}
          size="md"
        />
      </Card>
    </Animated.View>
  )
}
