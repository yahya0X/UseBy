// Pure data rules: no React, no storage, no phone APIs. The store calls these
// and the unit tests check them directly.

import { addDays, daysBetween, todayISO, weekdayName, type ISODate } from './dates';
import { expiredMessage } from './describe';
import { computeExpiry } from './expiry';
import type { Place } from './shelfLife';
import type { Data, Draft, Item, SavedProduct, Settings, ShoppingItem } from './store';

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  places: ['fridge', 'freezer', 'pantry'],
  reminderHour: 18,
  reminderMinute: 0,
  warnDayBefore: true,
  seenRowTip: false,
};

let counter = 0;
export function newId(): string {
  return `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Recompute the derived date from the item's inputs. */
export function withExpiry<T extends Omit<Item, 'expiresOn' | 'expiryReason'>>(x: T): T & Pick<Item, 'expiresOn' | 'expiryReason'> {
  const e = computeExpiry(x);
  return { ...x, expiresOn: e.date, expiryReason: e.reason };
}

/** Bring a saved item up to date. Items saved by the first version had only `expiresOn`. */
export function migrateItem(raw: Partial<Item>, today: ISODate = todayISO()): Item {
  return withExpiry({
    id: raw.id ?? newId(),
    name: raw.name ?? 'Unnamed item',
    brand: raw.brand,
    quantity: raw.quantity,
    category: raw.category,
    barcode: raw.barcode,
    imageUrl: raw.imageUrl,
    count: raw.count ?? 1,
    place: raw.place ?? 'fridge',
    printedDate: raw.printedDate ?? raw.expiresOn ?? today,
    frozenOn: raw.place === 'freezer' ? raw.frozenOn : undefined,
    addedOn: raw.addedOn ?? today,
    status: raw.status ?? 'active',
    closedOn: raw.closedOn,
  });
}

/** Saved or restored data, with defaults filled in and old items migrated. */
export function normalizeData(parsed: Partial<Data>): Data {
  return {
    items: (parsed.items ?? []).map(i => migrateItem(i)),
    shopping: parsed.shopping ?? [],
    settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
    products: parsed.products ?? {},
  };
}

/** Build a full item from a draft (also used to preview the date before saving). */
export function itemFromDraft(x: Draft, today: ISODate): Item {
  return withExpiry({
    id: newId(),
    name: x.name.trim() || 'Unnamed item',
    brand: x.brand,
    quantity: x.quantity,
    category: x.category,
    barcode: x.barcode,
    imageUrl: x.imageUrl,
    count: Math.max(1, x.count),
    place: x.place,
    printedDate: x.printedDate ?? addDays(today, 3),
    frozenOn: x.place === 'freezer' ? today : undefined,
    addedOn: today,
    status: 'active',
  });
}

/** Remember scanned products so the next scan is instant and works offline. */
export function rememberProducts(products: Record<string, SavedProduct>, added: Item[], today: ISODate): Record<string, SavedProduct> {
  const next = { ...products };
  for (const it of added) {
    if (!it.barcode) continue;
    next[it.barcode] = {
      name: it.name,
      brand: it.brand,
      quantity: it.quantity,
      category: it.category,
      place: it.place,
      imageUrl: it.imageUrl,
      shelfDays: Math.max(0, daysBetween(today, it.printedDate)),
    };
  }
  return next;
}

/** Into the freezer: the clock pauses from today. Out of it: back to the pack date. */
export function movedTo(item: Item, place: Place, today: ISODate): Item {
  if (item.place === place) return item;
  return withExpiry({ ...item, place, frozenOn: place === 'freezer' ? today : undefined });
}

/** Give food more days by extending whatever currently sets its date. */
export function extendedBy(item: Item, days: number): Item {
  if (item.expiryReason === 'frozen') return withExpiry({ ...item, frozenOn: addDays(item.frozenOn!, days) });
  return withExpiry({ ...item, printedDate: addDays(item.printedDate, days) });
}

/** Use one of several, or mark a single item used. */
export function usedOne(item: Item, today: ISODate): Item {
  return item.count > 1 ? { ...item, count: item.count - 1 } : { ...item, status: 'used', closedOn: today };
}

/** Add to the shopping list unless the same name is already waiting to be bought. */
export function withShoppingAdded(list: ShoppingItem[], name: string): ShoppingItem[] {
  const clean = name.trim();
  if (!clean) return list;
  if (list.some(s => !s.done && s.name.toLowerCase() === clean.toLowerCase())) return list;
  return [{ id: newId(), name: clean, done: false }, ...list];
}

/** Food still in the kitchen, soonest first, then by name. */
export function activeItems(items: Item[]): Item[] {
  return items
    .filter(i => i.status === 'active')
    .sort((a, b) => (a.expiresOn === b.expiresOn ? a.name.localeCompare(b.name) : a.expiresOn < b.expiresOn ? -1 : 1));
}

/* ---------- Home screen groups ---------- */

export type Group = { key: string; title: string; sub?: string; items: Item[]; tone?: 'danger' };

/** Past its date, today, tomorrow, each of the next days, then later. Expects sorted items. */
export function groupItems(items: Item[], today: ISODate): Group[] {
  const groups = new Map<string, Group>();
  const add = (key: string, title: string, item: Item, sub?: string, tone?: 'danger') => {
    if (!groups.has(key)) groups.set(key, { key, title, sub, items: [], tone });
    groups.get(key)!.items.push(item);
  };
  for (const item of items) {
    const n = daysBetween(today, item.expiresOn);
    if (expiredMessage(item, today)) add('past', 'Past its date', item, 'if in doubt, throw it out', 'danger');
    else if (n === 0) add('today', 'Today', item);
    else if (n === 1) add('tomorrow', 'Tomorrow', item);
    else if (n < 7) add(item.expiresOn, weekdayName(item.expiresOn), item, `in ${n} days`);
    else add('later', 'Later', item);
  }
  return [...groups.values()];
}

/* ---------- Backup file ---------- */

const BACKUP_APP = 'useby';
const BACKUP_VERSION = 1;
export const NOT_A_BACKUP = 'That file isn’t a UseBy backup. Pick the .json file you exported.';

export function makeBackup(data: Data, now: Date = new Date()): string {
  return JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), data }, null, 2);
}

export type ParsedBackup = { ok: true; data: Data } | { ok: false; error: string };

/** Check a backup file's text and turn it into data ready to save. */
export function parseBackup(text: string): ParsedBackup {
  let file: { app?: unknown; data?: Partial<Data> } | null;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, error: NOT_A_BACKUP };
  }
  if (!file || typeof file !== 'object' || file.app !== BACKUP_APP || !file.data || !Array.isArray(file.data.items)) {
    return { ok: false, error: NOT_A_BACKUP };
  }
  const data = normalizeData(file.data);
  // Restoring happens from Settings, so onboarding is already done on this phone.
  data.settings = { ...data.settings, onboarded: true };
  return { ok: true, data };
}
