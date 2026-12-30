import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { Platform } from 'react-native'

import { useWorld } from '@/features/world/world-provider'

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

/** At sign-out, from either world: the next person must not hear about these chats. */
export const dropReminders = () =>
  (last = last
    .then(async () => {
      await Notifications.cancelAllScheduledNotificationsAsync()
      await Notifications.dismissAllNotificationsAsync()
    })
    .catch(() => undefined))

/**
 * Keeps the phone's reminders the same as `plan`. The first one asks whether Kite may send them. Off leaves them as they
 * are: real money keeps its reminders while you look around the demo, or while the app is still starting.
 */
export function useReminders(on: boolean, plan: Reminder[]) {
  const wanted = JSON.stringify(plan)
  useEffect(() => {
    if (!on) return
    last = last.then(() => put(JSON.parse(wanted) as Reminder[])).catch(() => undefined)
  }, [on, wanted])
}

/** A tap on a reminder opens that chat. */
export function useReminderTaps() {
  const router = useRouter()
  const { busy, choose, world } = useWorld()
  const tapped = Notifications.useLastNotificationResponse()
  useEffect(() => {
    const id = tapped?.notification.request.content.data?.personId
    if (typeof id !== 'string') return
    // Only real matches have reminders. The tap is still there once that world has opened.
    if (world !== 'real') return choose('real')
    // Kept by the phone otherwise, and it would open again on the next start.
    Notifications.clearLastNotificationResponse()
    router.push({ pathname: '/chat/[id]', params: { id } })
    // `busy` is here to try again once switching is allowed.
  }, [busy, choose, router, tapped, world])
}
