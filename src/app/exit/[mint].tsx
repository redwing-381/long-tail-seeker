import { useLocalSearchParams } from 'expo-router'

import { ExitFeatureEntry } from '@/features/exit/exit-feature-entry'

export default function Exit() {
  const { mint } = useLocalSearchParams<{ mint: string }>()
  return <ExitFeatureEntry mint={mint} />
}
