import Ionicons from '@expo/vector-icons/Ionicons'
import { address as toAddress } from '@solana/kit'
import { Card } from 'heroui-native/card'
import { Chip } from 'heroui-native/chip'
import type { ReactNode } from 'react'
import { View } from 'react-native'

import { useTheme } from '@/features/shell/data-access/use-theme'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { ellipsify } from '@/features/wallet/util/ellipsify'

// The signed-in wallet, with the Seeker extras (.skr name, Genesis Token badge).
export function SessionUiAccountCard({ address, right }: { address: string; right?: ReactNode }) {
  const { tintColor } = useTheme()
  const addr = toAddress(address)
  const { data: skrDomain } = useGetPrimarySkrDomain(addr)
  const { data: isSeekerVerified } = useHasSeekerGenesisToken(addr)

  return (
    <Card className="gap-2 p-4">
      <View className="flex-row items-center gap-2">
        <Ionicons color={tintColor} name="shield-checkmark-outline" size={20} />
        <Card.Title className="flex-1 text-base font-semibold">{skrDomain ?? ellipsify(address)}</Card.Title>
        {right}
      </View>
      <Card.Description>{skrDomain ? `${ellipsify(address)} · signed in` : 'Signed in with Solana'}</Card.Description>
      {isSeekerVerified ? (
        <Chip className="self-start" color="success" size="sm" variant="soft">
          Seeker verified
        </Chip>
      ) : null}
    </Card>
  )
}
