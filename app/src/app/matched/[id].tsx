import { useLocalSearchParams } from 'expo-router'

import { MatchFeatureMatched } from '@/features/match/match-feature-matched'

export default function Matched() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <MatchFeatureMatched personId={id} />
}
