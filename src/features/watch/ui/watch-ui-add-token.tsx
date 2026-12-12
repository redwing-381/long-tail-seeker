import Ionicons from '@expo/vector-icons/Ionicons'
import * as Clipboard from 'expo-clipboard'
import { useEffect, useState } from 'react'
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
import { WatchUiPopularTokens, WatchUiTokenSearchResults } from '@/features/watch/ui/watch-ui-discover'
import { WatchUiWalletPicker } from '@/features/watch/ui/watch-ui-wallet-picker'
import { friendlyError } from '@/features/wallet/util/format-error'

const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const SEARCH_DELAY_MS = 350

// The text to search for, once typing pauses.
function useDebounced(value: string, ms: number) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return settled
}

export function WatchUiAddToken({ onAdded }: { onAdded?: () => void }) {
  const p = usePalette()
  const [mint, setMint] = useState('')
  const [focused, setFocused] = useState(false)
  const add = useAddToken()
  const { shake, style: shakeStyle } = useShake()
  const value = mint.trim()
  const valid = ADDRESS_RE.test(value)
  const searchText = useDebounced(valid ? '' : value, SEARCH_DELAY_MS)
  const searching = !valid && value.length >= 2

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
            Search by name or symbol, pick one below, or paste an address.
          </Txt>
        </View>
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
            accessibilityLabel="Search tokens or paste an address"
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
            placeholder="Search name, symbol or address"
            placeholderTextColor={p.faint}
            returnKeyType="done"
            style={{ color: p.ink, flex: 1, fontSize: 15, minHeight: 50 }}
            value={mint}
          />
          {mint ? (
            <PressableScale
              accessibilityLabel="Clear search"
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
        {valid ? (
          <>
            {add.error ? (
              <Txt tone="brand" variant="caption">
                {friendlyError(add.error)}
              </Txt>
            ) : null}
            <Button
              icon="eye"
              label={add.isPending ? 'Checking token…' : 'Watch token'}
              loading={add.isPending}
              onPress={submit}
              size="md"
            />
          </>
        ) : searching ? (
          <WatchUiTokenSearchResults onAdded={onAdded} query={searchText.length >= 2 ? searchText : value} />
        ) : (
          <>
            <WatchUiWalletPicker onAdded={onAdded} />
            <Divider />
            <WatchUiPopularTokens onAdded={onAdded} />
          </>
        )}
      </Card>
    </Animated.View>
  )
}
