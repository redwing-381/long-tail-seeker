import Ionicons from '@expo/vector-icons/Ionicons'
import { address as toAddress } from '@solana/kit'
import type { ReactNode } from 'react'
import { View } from 'react-native'

import { Pill } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import { font, radius, usePalette } from '@/features/ui/tokens'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { ellipsify } from '@/features/wallet/util/ellipsify'

function useAccount(address: string) {
  const addr = toAddress(address)
  const { data: skrDomain } = useGetPrimarySkrDomain(addr)
  const { data: isSeekerVerified } = useHasSeekerGenesisToken(addr)
  return { isSeekerVerified: !!isSeekerVerified, name: skrDomain ?? ellipsify(address), skrDomain }
}

// One line under a page title: the signed-in wallet and its Seeker badge.
export function SessionUiAccountLine({ address }: { address: string }) {
  const p = usePalette()
  const { isSeekerVerified, name } = useAccount(address)
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
      <Ionicons color={p.safe} name="shield-checkmark" size={14} />
      <Txt numberOfLines={1} tone="muted" variant="caption">
        {name}
      </Txt>
      {isSeekerVerified ? <Pill icon="phone-portrait" label="Seeker" tone="safe" /> : null}
    </View>
  )
}

// The signed-in wallet, with the Seeker extras (.skr name, Genesis Token badge).
export function SessionUiAccountCard({ address, right }: { address: string; right?: ReactNode }) {
  const p = usePalette()
  const { isSeekerVerified, name, skrDomain } = useAccount(address)
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }}>
      <View
        style={{
          alignItems: 'center',
          backgroundColor: p.ink,
          borderRadius: radius.pill,
          height: 48,
          justifyContent: 'center',
          width: 48,
        }}
      >
        <Txt style={{ color: p.onInk, fontFamily: font.heavy, fontSize: 18 }}>{name.slice(0, 1).toUpperCase()}</Txt>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Txt numberOfLines={1} variant="headline">
          {name}
        </Txt>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
          <Txt numberOfLines={1} tone="muted" variant="caption">
            {skrDomain ? `${ellipsify(address)} · ` : ''}Signed in with Solana
          </Txt>
          {isSeekerVerified ? <Pill icon="phone-portrait" label="Seeker verified" tone="safe" /> : null}
        </View>
      </View>
      {right}
    </View>
  )
}
