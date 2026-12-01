// One daily digest, scheduled on the phone (no server, no push service).
// Each day's message names the food actually due that day (see reminderPlan.ts),
// and everything is rescheduled whenever the list changes or the app opens.

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { planReminders } from './reminderPlan';
import type { Item, Settings } from './store';

export { REMINDER_TIMES, timeLabel } from './reminderPlan';

const CHANNEL_ID = 'digest';

export const remindersSupported = Platform.OS === 'ios' || Platform.OS === 'android';

/** Whether the phone currently lets UseBy show notifications. */
export async function remindersAllowed(): Promise<boolean> {
  if (!remindersSupported) return true;
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export function configureReminders() {
  if (!remindersSupported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Daily reminder',
      description: 'What to use up today',
      // Re-exported via `export *` from a .types file, which the lint rule can't trace; TypeScript checks it.
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.DEFAULT,
    }).catch(() => {});
  }
}

/** Ask for permission. Returns true when reminders can be shown. */
export async function requestReminderPermission(): Promise<boolean> {
  if (!remindersSupported) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const res = await Notifications.requestPermissionsAsync();
    return res.granted;
  } catch {
    return false;
  }
}

export async function rescheduleReminders(items: Item[], settings: Settings) {
  if (!remindersSupported) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (settings.reminderHour === null || !settings.onboarded) return;
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;

    // Four weeks ahead, at most one a day (well under the 64 pending
    // notifications iOS allows).
    for (const r of planReminders(items, settings, new Date())) {
      await Notifications.scheduleNotificationAsync({
        content: { title: r.title, body: r.body },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: r.at,
          channelId: CHANNEL_ID,
        },
      });
    }
  } catch {
    // Reminders are a convenience; never let them break the app.
  }
}
