import { Linking, Pressable, Text } from 'react-native'

const GECKOTERMINAL_URL = 'https://www.geckoterminal.com/solana'

// Rule 6: CoinGecko/GeckoTerminal attribution sits next to every block of their data.
export function ShellUiAttribution({
  label = 'On-chain data provided by GeckoTerminal',
  mint,
}: {
  label?: string
  mint?: string
}) {
  const url = mint ? `${GECKOTERMINAL_URL}/tokens/${mint}` : GECKOTERMINAL_URL
  return (
    <Pressable accessibilityRole="link" hitSlop={8} onPress={() => void Linking.openURL(url)}>
      <Text className="text-xs text-neutral-500 underline dark:text-neutral-400">{label}</Text>
    </Pressable>
  )
}

export function ShellUiOurLabel() {
  return (
    <Text className="text-xs text-neutral-500 dark:text-neutral-400">
      Risk level and alerts are Exit Alarm’s own analysis.
    </Text>
  )
}
