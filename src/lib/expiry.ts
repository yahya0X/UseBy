// The one place that decides an item's real use-by date.
// Inputs are kept separately (pack date, opened, frozen) so any change can be
// undone and the date on the pack is never lost.
//
// Three simple rules:
// 1. Start from the date on the pack.
// 2. Opened: eat within N days of opening, or by the pack date if that's sooner.
// 3. In the freezer: keeps about 3 months from the day it went in (only if it
//    went in on or before its date). Take it out and rules 1-2 apply again.

import { addDays, type ISODate } from './dates';
import { FREEZER_DAYS, type Place } from './shelfLife';

export type ExpiryInput = {
  printedDate: ISODate;
  place: Place;
  openedOn?: ISODate;
  openedDays?: number;
  frozenOn?: ISODate;
};

export type ExpiryReason = 'printed' | 'opened' | 'frozen';
export type Expiry = { date: ISODate; reason: ExpiryReason };

/** The date opened food should be eaten by, ignoring the pack date. */
export function openedUntil(x: Pick<ExpiryInput, 'openedOn' | 'openedDays'>): ISODate | undefined {
  return x.openedOn && x.openedDays !== undefined ? addDays(x.openedOn, x.openedDays) : undefined;
}

export function computeExpiry(x: ExpiryInput): Expiry {
  let result: Expiry = { date: x.printedDate, reason: 'printed' };

  const opened = openedUntil(x);
  if (opened && opened < result.date) result = { date: opened, reason: 'opened' };

  // Freezing food that's already past its date doesn't make it good again.
  if (x.place === 'freezer' && x.frozenOn && x.frozenOn <= result.date) {
    const frozen = addDays(x.frozenOn, FREEZER_DAYS);
    if (frozen > result.date) result = { date: frozen, reason: 'frozen' };
  }
  return result;
}
