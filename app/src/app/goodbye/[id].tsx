import { useLocalSearchParams } from 'expo-router'

import { MatchFeatureGoodbye } from '@/features/match/match-feature-goodbye'

export default function Goodbye() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <MatchFeatureGoodbye personId={id} />
}
