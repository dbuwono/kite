import { useLocalSearchParams } from 'expo-router'

import { SafetyFeature } from '@/features/safety/safety-feature'

export default function Safety() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <SafetyFeature personId={id} />
}
