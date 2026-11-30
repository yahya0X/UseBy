// Plain-language explanations of an item's date, shared by the item screen,
// the home list and reminders.

import { daysBetween, formatShort, type ISODate } from './dates';
import type { Item } from './store';

/** Why the item has the date it has. */
export function describeExpiry(item: Item): string {
  switch (item.expiryReason) {
    case 'frozen':
      return `Frozen on ${formatShort(item.frozenOn!)}; keeps about 3 months in the freezer. Pack date: ${formatShort(item.printedDate)}.`;
    default:
      if (item.place === 'freezer' && item.frozenOn && item.frozenOn > item.expiresOn) {
        return 'It was already past its date when it went in the freezer, so freezing doesn’t extend it.';
      }
      return 'The date printed on the pack.';
  }
}

export type ExpiredMessage = { text: string; short: string };

/** Shown once an item is past its date. */
export function expiredMessage(item: Pick<Item, 'expiresOn'>, today: ISODate): ExpiredMessage | null {
  const n = daysBetween(item.expiresOn, today);
  if (n <= 0) return null;
  const ago = n === 1 ? 'yesterday' : `${n} days ago`;
  return { text: `Past its date (${ago}). If in doubt, throw it out.`, short: 'Past its date' };
}
