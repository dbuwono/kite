import { useLocalSearchParams } from 'expo-router'

import { ChatFeatureThread } from '@/features/chat/chat-feature-thread'

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <ChatFeatureThread personId={id} />
}
