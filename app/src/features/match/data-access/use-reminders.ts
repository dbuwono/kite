import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { Platform } from 'react-native'

import type { Reminder } from '../util/reminders'

const CHANNEL = 'turns'

const put = async (plan: Reminder[]) => {
  await Notifications.cancelAllScheduledNotificationsAsync()
  if (!plan.length) return
  // Android shows no question before there is a channel.
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      importance: AndroidImportance.HIGH,
      name: 'Your turn',
    })
  if (!(await Notifications.requestPermissionsAsync()).granted) return
  for (const { at, body, id, personId, title } of plan)
    await Notifications.scheduleNotificationAsync({
      content: { body, data: { personId }, title },
      identifier: id,
      trigger: { channelId: CHANNEL, date: at * 1000, type: Notifications.SchedulableTriggerInputTypes.DATE },
    })
}

// One at a time, so an older plan can never land after a newer one.
let last = Promise.resolve()

/** Keeps the phone's reminders the same as `plan`. The first one asks whether Kite may send them. */
export function useReminders(plan: Reminder[]) {
  const wanted = JSON.stringify(plan)
  useEffect(() => {
    last = last.then(() => put(JSON.parse(wanted) as Reminder[])).catch(() => undefined)
  }, [wanted])
}

/** A tap on a reminder opens that chat. */
export function useReminderTaps() {
  const router = useRouter()
  const tapped = Notifications.useLastNotificationResponse()
  useEffect(() => {
    const id = tapped?.notification.request.content.data?.personId
    if (typeof id !== 'string') return
    // Kept by the phone otherwise, and it would open again on the next start.
    Notifications.clearLastNotificationResponse()
    router.push({ pathname: '/chat/[id]', params: { id } })
  }, [router, tapped])
}
