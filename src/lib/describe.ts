// Plain-language explanations of an item's date, shared by the item screen,
// the home list and reminders.

import { daysBetween, formatShort, type ISODate } from './dates';
import type { Item } from './store';

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

export function openedAgo(openedOn: ISODate, today: ISODate): string {
  const n = daysBetween(openedOn, today);
  if (n <= 0) return 'Opened today';
  if (n === 1) return 'Opened yesterday';
  return `Opened ${n} days ago`;
}

/** Why the item has the date it has. */
export function describeExpiry(item: Item, today: ISODate): string {
  switch (item.expiryReason) {
    case 'opened':
      return `${openedAgo(item.openedOn!, today)}; keeps about ${days(item.openedDays ?? 0)} once opened. Pack date: ${formatShort(item.printedDate)}.`;
    case 'frozen':
      return `Frozen on ${formatShort(item.frozenOn!)}; keeps about 3 months in the freezer.`;
    case 'thawed':
      return `Thawed on ${formatShort(item.thawedOn!)}; eat within ${days(item.thawDays ?? 2)}. Don’t refreeze it.`;
    default:
      if (item.thawedOn && !item.openedOn) {
        return `Thawed on ${formatShort(item.thawedOn)}. Freezing paused it, so it’s back to its pack date. Don’t refreeze it.`;
      }
      if (item.place === 'freezer' && item.frozenOn && item.frozenOn > item.expiresOn) {
        return 'It was already past its date when it went in the freezer, so freezing doesn’t extend it.';
      }
      return item.openedOn
        ? `${openedAgo(item.openedOn, today)}; the pack date comes first.`
        : 'The date printed on the pack.';
  }
}

export type ExpiredMessage = { text: string; short: string; tone: 'danger' | 'warn' };

/** Past-date wording depends on the kind of date: safety vs quality. */
export function expiredMessage(item: Pick<Item, 'expiresOn' | 'dateKind' | 'expiryReason'>, today: ISODate): ExpiredMessage | null {
  const n = daysBetween(item.expiresOn, today);
  if (n <= 0) return null;
  const ago = n === 1 ? 'yesterday' : `${n} days ago`;
  // Opened or thawed food is a safety matter whatever the pack type.
  if (item.dateKind === 'use_by' || item.expiryReason === 'opened' || item.expiryReason === 'thawed') {
    return { text: `Past its use-by date (${ago}). Don’t eat it.`, short: `Past use-by · don’t eat`, tone: 'danger' };
  }
  return { text: `Best before passed ${ago}. Check how it looks and smells first.`, short: `Best before passed · check it`, tone: 'warn' };
}
