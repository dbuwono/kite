import { useLocalSearchParams } from 'expo-router'

import { MatchFeatureVanished } from '@/features/match/match-feature-vanished'

export default function Vanished() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <MatchFeatureVanished personId={id} />
}
