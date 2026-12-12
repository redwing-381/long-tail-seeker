import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { type SignInStage, useSignIn } from '@/features/session/data-access/use-session'
import { AlarmHero } from '@/features/ui/brand'
import { Button } from '@/features/ui/button'
import { haptic } from '@/features/ui/haptics'
import { Enter, useShake } from '@/features/ui/motion'
import { Notice } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import { usePalette } from '@/features/ui/tokens'
import { formatError, friendlyError } from '@/features/wallet/util/format-error'

const STAGES: { key: SignInStage; label: string }[] = [
  { key: 'challenge', label: 'Contacting Exit Alarm' },
  { key: 'wallet', label: 'Approve in your wallet' },
  { key: 'verify', label: 'Checking your signature' },
  { key: 'import', label: 'Importing your tokens' },
]

const POINTS: { icon: 'wallet-outline' | 'pulse-outline' | 'notifications-outline'; text: string }[] = [
  { icon: 'wallet-outline', text: 'Imports the tokens in your wallet' },
  { icon: 'pulse-outline', text: 'Watches developer wallets and liquidity, around the clock' },
  { icon: 'notifications-outline', text: 'Sends an alert within seconds, even when your phone is locked' },
]

function isCancel(error: unknown) {
  const text = `${(error as { code?: unknown })?.code ?? ''} ${formatError(error)}`
  return /cancel|declin|reject|CancellationException/i.test(text)
}

// F1 onboarding. One wallet prompt: connect plus a Sign-In with Solana signature,
// which proves the wallet is yours (rule 3). It costs nothing and moves no funds.
export function SessionFeatureSignIn() {
  const p = usePalette()
  const insets = useSafeAreaInsets()
  const signIn = useSignIn()
  const { shake, style: shakeStyle } = useShake()
  const [stage, setStage] = useState<SignInStage | null>(null)
  const stageIndex = stage ? STAGES.findIndex((s) => s.key === stage) : -1
  const error = signIn.error

  function start() {
    signIn.mutate(setStage, {
      onError: (e) => {
        if (!isCancel(e)) {
          haptic.error()
          shake()
        }
      },
      onSettled: () => setStage(null),
      onSuccess: () => haptic.success(),
    })
  }

  return (
    <View
      style={{
        backgroundColor: p.bg,
        flex: 1,
        paddingBottom: insets.bottom + 16,
        paddingHorizontal: 24,
        paddingTop: insets.top + 8,
      }}
    >
      <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center', gap: 20 }}>
        <AlarmHero size={200} />
        <Enter index={2} style={{ gap: 10 }}>
          <Txt center variant="display">
            Know before the rug
          </Txt>
          <Txt center style={{ paddingHorizontal: 8 }} tone="muted">
            Exit Alarm watches the small Solana tokens you hold and alerts you the moment a developer sells or liquidity
            is pulled.
          </Txt>
        </Enter>
        <Enter index={3} style={{ alignSelf: 'stretch', gap: 14, paddingTop: 8 }}>
          {POINTS.map((pt) => (
            <View key={pt.text} style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }}>
              <View
                style={{
                  alignItems: 'center',
                  backgroundColor: p.surfaceAlt,
                  borderRadius: 12,
                  height: 36,
                  justifyContent: 'center',
                  width: 36,
                }}
              >
                <Ionicons color={p.ink} name={pt.icon} size={18} />
              </View>
              <Txt style={{ flex: 1 }} tone="soft">
                {pt.text}
              </Txt>
            </View>
          ))}
        </Enter>
      </View>

      <Enter index={4} style={{ gap: 12 }}>
        {signIn.isPending && stageIndex >= 0 ? (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={{ flexDirection: 'row', gap: 6 }}>
            {STAGES.map((s, i) => (
              <View
                key={s.key}
                style={{
                  backgroundColor: i <= stageIndex ? p.brand : p.surfaceAlt,
                  borderRadius: 3,
                  flex: 1,
                  height: 4,
                }}
              />
            ))}
          </Animated.View>
        ) : null}
        {error && !signIn.isPending ? (
          <Animated.View entering={FadeIn} style={shakeStyle}>
            {isCancel(error) ? (
              <Notice title="Sign-in cancelled" tone="info">
                Nothing happened in your wallet. Tap below to try again.
              </Notice>
            ) : (
              <Notice title="Couldn’t sign in" tone="danger">
                {friendlyError(error, 'Sign-in didn’t finish. Try again.')}
              </Notice>
            )}
          </Animated.View>
        ) : null}
        <Button
          icon={signIn.isPending ? undefined : 'shield-checkmark'}
          label={signIn.isPending && stageIndex >= 0 ? `${STAGES[stageIndex].label}…` : 'Connect wallet and sign in'}
          loading={signIn.isPending}
          onPress={start}
          size="lg"
        />
        <Txt center tone="faint" variant="caption">
          Signing in proves you own the wallet. It costs nothing and moves no funds.
        </Txt>
      </Enter>
    </View>
  )
}
