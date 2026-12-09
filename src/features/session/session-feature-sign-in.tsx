import Ionicons from '@expo/vector-icons/Ionicons'
import { Button } from 'heroui-native/button'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { type SignInStage, useSignIn } from '@/features/session/data-access/use-session'
import { formatError } from '@/features/wallet/util/format-error'

const STAGE_LABEL: Record<SignInStage, string> = {
  challenge: 'Contacting Exit Alarm…',
  import: 'Importing your tokens…',
  verify: 'Checking your signature…',
  wallet: 'Approve in your wallet…',
}

function isCancel(error: unknown) {
  const text = `${(error as { code?: unknown })?.code ?? ''} ${formatError(error)}`
  return /cancel|declin|reject|CancellationException/i.test(text)
}

// F1 onboarding. One wallet prompt: connect plus a Sign-In with Solana signature,
// which proves the wallet is yours (rule 3). It costs nothing and moves no funds.
export function SessionFeatureSignIn() {
  const { tintColor } = useTheme()
  const signIn = useSignIn()
  const [stage, setStage] = useState<SignInStage | null>(null)

  const error = signIn.error
  return (
    <View className="flex-1 justify-center gap-8 py-10">
      <View className="items-center gap-4">
        <View
          className="items-center justify-center bg-red-100 dark:bg-red-950"
          style={{ borderRadius: 40, height: 80, width: 80 }}
        >
          <Ionicons color="#DC2626" name="alarm-outline" size={40} />
        </View>
        <Text className="text-center text-3xl font-bold text-neutral-900 dark:text-white">Exit Alarm</Text>
        <Text className="text-center text-base leading-6 text-neutral-600 dark:text-neutral-300">
          Get a push the moment a token you hold has its developer selling or its liquidity pulled, and exit in one tap.
        </Text>
      </View>

      <View className="gap-3">
        {[
          ['wallet-outline', 'Imports the tokens in your wallet'],
          ['pulse-outline', 'Watches developer wallets and liquidity around the clock'],
          ['notifications-outline', 'Alerts your phone within seconds, even when it’s locked'],
        ].map(([icon, text]) => (
          <View className="flex-row items-center gap-3" key={text}>
            <Ionicons color={tintColor} name={icon as 'wallet-outline'} size={20} />
            <Text className="flex-1 text-base text-neutral-800 dark:text-neutral-200">{text}</Text>
          </View>
        ))}
      </View>

      <View className="gap-3">
        <Button
          isDisabled={signIn.isPending}
          onPress={() => signIn.mutate(setStage, { onSettled: () => setStage(null) })}
          size="lg"
        >
          {signIn.isPending && stage ? STAGE_LABEL[stage] : 'Connect wallet and sign in'}
        </Button>
        <Text className="text-center text-sm text-neutral-500 dark:text-neutral-400">
          Signing in proves you own the wallet. It doesn’t cost anything or move funds.
        </Text>
        {error ? (
          <Text className="text-center text-sm text-red-600 dark:text-red-400">
            {isCancel(error) ? 'Sign-in was cancelled in the wallet. Tap the button to try again.' : formatError(error)}
          </Text>
        ) : null}
      </View>
    </View>
  )
}
