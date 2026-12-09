import { useLocalSearchParams } from 'expo-router'

import { TokenFeatureDetail } from '@/features/token/token-feature-detail'

export default function Token() {
  const { incident, mint } = useLocalSearchParams<{ incident?: string; mint: string }>()
  return <TokenFeatureDetail incidentId={incident} mint={mint} />
}
