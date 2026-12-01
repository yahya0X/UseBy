// What the daily reminder says and when it fires. Pure logic: the phone-side
// scheduling lives in reminders.ts.

import { addDays, daysBetween, fromISO, todayISO, type ISODate } from './dates';
import type { Item, Settings } from './store';

/** Quick picks; any other time can be set as a custom time. */
export const REMINDER_TIMES: { hour: number; label: string }[] = [
  { hour: 8, label: '8 AM' },
  { hour: 12, label: '12 PM' },
  { hour: 18, label: '6 PM' },
  { hour: 20, label: '8 PM' },
];

/** How far ahead reminders are scheduled. Rescheduled whenever the app opens. */
export const REMINDER_HORIZON_DAYS = 28;

/** "6:30 PM" */
export const timeLabel = (h: number, m = 0) => `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;

export type ParsedTime = { ok: true; hour: number; minute: number } | { ok: false; field: 'hour' | 'minute'; error: string };

/** Read the typed hour (1-12), minutes (0-59) and AM/PM into a 24-hour time. */
export function parseTime(hourText: string, minuteText: string, pm: boolean): ParsedTime {
  const h = hourText.trim();
  const m = minuteText.trim();
  if (!/^\d{1,2}$/.test(h) || Number(h) < 1 || Number(h) > 12) return { ok: false, field: 'hour', error: 'Hour must be from 1 to 12.' };
  if (!/^\d{1,2}$/.test(m) || Number(m) > 59) return { ok: false, field: 'minute', error: 'Minutes must be from 00 to 59.' };
  return { ok: true, hour: (Number(h) % 12) + (pm ? 12 : 0), minute: Number(m) };
}

function list(names: string[]): string {
  if (names.length <= 1) return names.join('');
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** The message for one day, or null if nothing is due. */
export function digestFor(day: ISODate, items: Item[], warnDayBefore: boolean, includeOverdue: boolean) {
  const active = items.filter(i => i.status === 'active');
  const overdue = includeOverdue ? active.filter(i => i.expiresOn < day) : [];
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

export type PlannedReminder = { at: Date; title: string; body: string };

/**
 * The reminders to schedule from `now`: at most one a day at the chosen time,
 * only on days when something needs using. The first upcoming one (today's or
 * tomorrow's) also lists anything already past its date.
 */
export function planReminders(items: Item[], settings: Settings, now: Date, horizon = REMINDER_HORIZON_DAYS): PlannedReminder[] {
  if (settings.reminderHour === null || !settings.onboarded) return [];
  const today = todayISO(now);
  const out: PlannedReminder[] = [];
  let firstUpcoming = true;
  for (let i = 0; i < horizon; i++) {
    const day = addDays(today, i);
    const at = fromISO(day);
    at.setHours(settings.reminderHour, settings.reminderMinute ?? 0, 0, 0);
    if (at.getTime() <= now.getTime()) continue;
    const msg = digestFor(day, items, settings.warnDayBefore, firstUpcoming && daysBetween(today, day) <= 1);
    firstUpcoming = false;
    if (msg) out.push({ at, ...msg });
  }
  return out;
}
