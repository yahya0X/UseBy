// One daily digest, scheduled on the phone (no server, no push service).
// We schedule the next 7 days one by one so each message can name the food
// that is actually due that day, and reschedule whenever the list changes.

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { addDays, daysBetween, fromISO, todayISO } from './dates';
import type { Item, Settings } from './store';

const CHANNEL_ID = 'digest';
const REMINDER_HORIZON_DAYS = 28;

/** Quick picks; any other time can be set as a custom time. */
export const REMINDER_TIMES: { hour: number; label: string }[] = [
  { hour: 8, label: '8 AM' },
  { hour: 12, label: '12 PM' },
  { hour: 18, label: '6 PM' },
  { hour: 20, label: '8 PM' },
];

/** "6:30 PM" */
export const timeLabel = (h: number, m = 0) => `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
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

function list(names: string[]): string {
  if (names.length <= 1) return names.join('');
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** The message for one day, or null if nothing is due. Exported for testing. */
export function digestFor(day: string, items: Item[], warnDayBefore: boolean, isFirstDay: boolean) {
  const active = items.filter(i => i.status === 'active');
  // On the first reminder, include anything already past its date too.
  const overdue = isFirstDay ? active.filter(i => i.expiresOn < day) : [];
  const due = active.filter(i => i.expiresOn === day);
  const tomorrow = warnDayBefore ? active.filter(i => i.expiresOn === addDays(day, 1)) : [];
  if (overdue.length === 0 && due.length === 0 && tomorrow.length === 0) return null;
  const parts: string[] = [];
  if (overdue.length) parts.push(`Past its date: ${list(overdue.map(i => i.name.toLowerCase()))}.`);
  if (due.length) parts.push(`Use today: ${list(due.map(i => i.name.toLowerCase()))}.`);
  if (tomorrow.length) parts.push(`Tomorrow: ${list(tomorrow.map(i => i.name.toLowerCase()))}.`);
  const title = due.length
    ? `${due.length} thing${due.length === 1 ? '' : 's'} to use today`
    : overdue.length
      ? 'Some food is past its date'
      : 'Heads-up for tomorrow';
  return { title, body: parts.join(' ') };
}

export async function rescheduleReminders(items: Item[], settings: Settings) {
  if (!remindersSupported) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (settings.reminderHour === null || !settings.onboarded) return;
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;

    const now = new Date();
    const today = todayISO(now);
    // Four weeks ahead, one notification per day at most (well under the
    // 64 pending notifications iOS allows). Rescheduled every time the app
    // opens or the list changes, so it keeps rolling forward.
    let firstUpcoming = true;
    for (let i = 0; i < REMINDER_HORIZON_DAYS; i++) {
      const day = addDays(today, i);
      const at = fromISO(day);
      at.setHours(settings.reminderHour, settings.reminderMinute ?? 0, 0, 0);
      if (at.getTime() <= now.getTime()) continue;
      const msg = digestFor(day, items, settings.warnDayBefore, firstUpcoming && daysBetween(today, day) <= 1);
      firstUpcoming = false;
      if (!msg) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: msg.title, body: msg.body },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: at,
          channelId: CHANNEL_ID,
        },
      });
    }
  } catch {
    // Reminders are a convenience; never let them break the app.
  }
}
