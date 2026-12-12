import Ionicons from '@expo/vector-icons/Ionicons'
import { Linking } from 'react-native'

import { PressableScale } from '@/features/ui/pressable-scale'
import { Txt } from '@/features/ui/text'
import { usePalette } from '@/features/ui/tokens'

const GECKOTERMINAL_URL = 'https://www.geckoterminal.com/solana'

// Rule 6: CoinGecko/GeckoTerminal attribution sits next to every block of their data.
export function ShellUiAttribution({
  href,
  label = 'On-chain data provided by GeckoTerminal',
  mint,
}: {
  href?: string
  label?: string
  mint?: string
}) {
  const p = usePalette()
  const url = href ?? (mint ? `${GECKOTERMINAL_URL}/tokens/${mint}` : GECKOTERMINAL_URL)
  return (
    <PressableScale
      accessibilityLabel={label}
      accessibilityRole="link"
      feedback="none"
      hitSlop={8}
      onPress={() => void Linking.openURL(url)}
      scaleTo={0.97}
      style={{ alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 4 }}
    >
      <Txt style={{ textDecorationLine: 'underline' }} tone="muted" variant="caption">
        {label}
      </Txt>
      <Ionicons color={p.muted} name="open-outline" size={12} />
    </PressableScale>
  )
}

export function ShellUiOurLabel() {
  return (
    <Txt tone="faint" variant="caption">
      Risk level and alerts are Exit Alarm’s own analysis.
    </Txt>
  )
}
