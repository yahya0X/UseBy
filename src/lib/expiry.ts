// The one place that decides an item's real use-by date.
// Inputs are kept separately (pack date, frozen) so any change can be
// undone and the date on the pack is never lost.
//
// Two simple rules:
// 1. Start from the date on the pack.
// 2. In the freezer: keeps about 3 months from the day it went in (only if it
//    went in on or before its date). Take it out and it's back to the pack date.

import { addDays, type ISODate } from './dates';
import { FREEZER_DAYS, type Place } from './shelfLife';

export type ExpiryInput = {
  printedDate: ISODate;
  place: Place;
  frozenOn?: ISODate;
};

export type ExpiryReason = 'printed' | 'frozen';
export type Expiry = { date: ISODate; reason: ExpiryReason };

export function computeExpiry(x: ExpiryInput): Expiry {
  let result: Expiry = { date: x.printedDate, reason: 'printed' };

  // Freezing food that's already past its date doesn't make it good again.
  if (x.place === 'freezer' && x.frozenOn && x.frozenOn <= result.date) {
    const frozen = addDays(x.frozenOn, FREEZER_DAYS);
    if (frozen > result.date) result = { date: frozen, reason: 'frozen' };
  }
  return result;
}
