// The one place that decides an item's real use-by date.
// Inputs are kept separately (printed date, opened, frozen, thawed) so any
// change can be undone and the original printed date is never lost.

import { addDays, type ISODate } from './dates';
import { FREEZER_DAYS, type DateKind, type Place } from './shelfLife';

export type ExpiryInput = {
  printedDate: ISODate;
  place: Place;
  dateKind?: DateKind;
  openedOn?: ISODate;
  openedDays?: number;
  frozenOn?: ISODate;
  thawedOn?: ISODate;
  thawDays?: number;
};

export type ExpiryReason = 'printed' | 'opened' | 'frozen' | 'thawed';
export type Expiry = { date: ISODate; reason: ExpiryReason };

export function computeExpiry(x: ExpiryInput): Expiry {
  let result: Expiry = { date: x.printedDate, reason: 'printed' };
  if (x.thawedOn) {
    const thawEnd = addDays(x.thawedOn, x.thawDays ?? 2);
    if (x.dateKind === 'use_by') {
      // Safety food (meat, fish): once thawed, eat within the short window, whatever the pack said.
      result = { date: thawEnd, reason: 'thawed' };
    } else if (thawEnd > x.printedDate) {
      // Quality food (best before): freezing paused it. If its pack date is still ahead,
      // it goes back to that date; if the pack date passed while frozen, it gets the short window.
      result = { date: thawEnd, reason: 'thawed' };
    }
  }

  // Opening shortens it, counted from the day it was opened.
  if (x.openedOn && x.openedDays !== undefined) {
    const cap = addDays(x.openedOn, x.openedDays);
    if (cap < result.date) result = { date: cap, reason: 'opened' };
  }

  // The freezer pauses everything, but only if the food went in on or before
  // its date. Freezing food that's already past its date doesn't make it good again.
  if (x.place === 'freezer' && x.frozenOn && x.frozenOn <= result.date) {
    const frozen = addDays(x.frozenOn, FREEZER_DAYS);
    if (frozen > result.date) result = { date: frozen, reason: 'frozen' };
  }
  return result;
}
