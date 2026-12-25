import { Tabs } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { useMatches } from '@/features/match/data-access/match-provider'
import { openChats, YOU } from '@/features/match/util/match-book'
import { color } from '@/ui/theme'
import { UiIcon, type IconName } from '@/ui/ui-icon'

const icon = (name: IconName, dot = false) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return (
      <View>
        <UiIcon color={focused ? color.ink : color.idle} name={name} size={27} />
        {dot ? <View style={styles.dot} /> : null}
      </View>
    )
  }

export default function TabsLayout() {
  const { book } = useMatches()
  const yourTurn = openChats(book).some((chat) => chat.match.turn === YOU)
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: color.ground },
        tabBarShowLabel: false,
        tabBarStyle: styles.bar,
      }}
    >
      <Tabs.Screen name="index" options={{ tabBarAccessibilityLabel: 'Discover', tabBarIcon: icon('home') }} />
      <Tabs.Screen
        name="chats"
        options={{
          tabBarAccessibilityLabel: yourTurn ? 'Chats, your turn to reply' : 'Chats',
          tabBarIcon: icon('chat', yourTurn),
        }}
      />
      <Tabs.Screen name="you" options={{ tabBarAccessibilityLabel: 'You', tabBarIcon: icon('user') }} />
    </Tabs>
  )
}

const styles = StyleSheet.create({
  bar: { backgroundColor: color.ground, borderTopWidth: 0, elevation: 0, paddingTop: 6 },
  dot: {
    backgroundColor: color.red,
    borderRadius: 5,
    height: 10,
    position: 'absolute',
    right: -5,
    top: -3,
    width: 10,
  },
})
