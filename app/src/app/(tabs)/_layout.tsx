import { NativeTabs } from 'expo-router/native-tabs'
import { Platform } from 'react-native'

import { useMatches } from '@/features/match/data-access/match-provider'
import { useReminderTaps } from '@/features/match/data-access/use-reminders'
import { openChats, YOU } from '@/features/match/util/match-book'
import { color, font } from '@/ui/theme'

// On iOS the bar floats over the page, so each screen keeps its own distance with `useTabBarInset`.
const manualInsets = Platform.OS === 'ios'

// Left alone, Android tints the bar and its marker from the system palette, which is not ours.
const android =
  Platform.OS === 'android'
    ? {
        backgroundColor: color.ground,
        iconColor: { default: color.muted, selected: color.red },
        indicatorColor: color.panel,
        labelStyle: { color: color.muted, fontFamily: font.bold },
        rippleColor: color.panelPressed,
      }
    : null

export default function TabsLayout() {
  const { book, invites } = useMatches()
  useReminderTaps()
  const yourTurn = openChats(book).filter((chat) => chat.match.turn === YOU).length + invites.length
  return (
    <NativeTabs
      badgeBackgroundColor={color.red}
      labelStyle={{ fontFamily: font.bold }}
      minimizeBehavior="never"
      tintColor={color.red}
      {...android}
    >
      <NativeTabs.Trigger disableAutomaticContentInsets={manualInsets} name="index">
        <NativeTabs.Trigger.Icon
          src={{
            default: require('@/assets/images/tab-discover.png'),
            selected: require('@/assets/images/tab-discover-on.png'),
          }}
        />
        <NativeTabs.Trigger.Label>Discover</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger disableAutomaticContentInsets={manualInsets} name="chats">
        <NativeTabs.Trigger.Icon
          md={{ default: 'chat_bubble', selected: 'chat_bubble' }}
          sf={{ default: 'message', selected: 'message.fill' }}
        />
        <NativeTabs.Trigger.Label>Chats</NativeTabs.Trigger.Label>
        {yourTurn ? <NativeTabs.Trigger.Badge>{String(yourTurn)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger disableAutomaticContentInsets={manualInsets} name="you">
        <NativeTabs.Trigger.Icon
          md="account_circle"
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
        />
        <NativeTabs.Trigger.Label>You</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}
