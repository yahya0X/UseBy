// App state: items, shopping list, settings and remembered products, saved on
// the phone. expo-sqlite's localStorage is backed by SQLite on iOS/Android and
// is the browser's own localStorage on web. No account, nothing synced.

import 'expo-sqlite/localStorage/install';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { addDays, daysBetween, todayISO, type ISODate } from './dates';
import { computeExpiry, type ExpiryReason } from './expiry';
import { defaultDateKind, openedDaysFor, thawDaysFor, type DateKind, type Place } from './shelfLife';

export type ItemStatus = 'active' | 'used' | 'tossed';

export type Item = {
  id: string;
  name: string;
  brand?: string;
  quantity?: string;
  category?: string;
  barcode?: string;
  imageUrl?: string;
  count: number;
  place: Place;
  dateKind: DateKind;
  /** The date on the pack (or the estimate for fresh food). Never overwritten by rules. */
  printedDate: ISODate;
  openedOn?: ISODate;
  openedDays?: number;
  frozenOn?: ISODate;
  thawedOn?: ISODate;
  thawDays?: number;
  /** The real date after opened / freezer / thaw rules. Derived, kept for sorting. */
  expiresOn: ISODate;
  expiryReason: ExpiryReason;
  addedOn: ISODate;
  status: ItemStatus;
  closedOn?: ISODate;
};

export type ShoppingItem = { id: string; name: string; done: boolean };

/** What the phone remembers about a barcode it has seen before. */
export type SavedProduct = {
  name: string;
  brand?: string;
  quantity?: string;
  category?: string;
  place: Place;
  imageUrl?: string;
  dateKind: DateKind;
  /** Days between adding it and its printed date last time. */
  shelfDays?: number;
};

export type Settings = {
  onboarded: boolean;
  places: Place[];
  /** Hour (0-23) of the daily digest, or null when reminders are off. */
  reminderHour: number | null;
  warnDayBefore: boolean;
  /** The one-time tip explaining the row buttons has been dismissed. */
  seenRowTip: boolean;
};

/** The item being added, carried across the scan → date → confirm screens. */
export type Draft = {
  name: string;
  brand?: string;
  quantity?: string;
  category?: string;
  barcode?: string;
  imageUrl?: string;
  place: Place;
  dateKind?: DateKind;
  printedDate?: ISODate;
  openedOn?: ISODate;
  openedDays?: number;
  count: number;
  /** Shelf life remembered from the last time this barcode was added. */
  rememberedDays?: number;
};

type Data = {
  items: Item[];
  shopping: ShoppingItem[];
  settings: Settings;
  products: Record<string, SavedProduct>;
};

const KEY = 'useby:v1';
const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  places: ['fridge', 'freezer', 'pantry'],
  reminderHour: 18,
  warnDayBefore: true,
  seenRowTip: false,
};
export const EMPTY_DRAFT: Draft = { name: '', place: 'fridge', count: 1 };

type Storage = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
const storage = (globalThis as unknown as { localStorage?: Storage }).localStorage;

let counter = 0;
function newId() {
  return `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Recompute the derived date from the item's inputs. */
export function withExpiry<T extends Omit<Item, 'expiresOn' | 'expiryReason'>>(x: T): T & Pick<Item, 'expiresOn' | 'expiryReason'> {
  const e = computeExpiry(x);
  return { ...x, expiresOn: e.date, expiryReason: e.reason };
}

// Items saved by the first version had only `expiresOn` (rules already applied).
function migrateItem(raw: Partial<Item>): Item {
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
    dateKind: raw.dateKind ?? defaultDateKind(raw.name ?? '', raw.category),
    printedDate: raw.printedDate ?? raw.expiresOn ?? todayISO(),
    openedOn: raw.openedOn,
    openedDays: raw.openedDays,
    frozenOn: raw.frozenOn,
    thawedOn: raw.thawedOn,
    thawDays: raw.thawDays,
    addedOn: raw.addedOn ?? todayISO(),
    status: raw.status ?? 'active',
    closedOn: raw.closedOn,
  });
}

function load(): Data {
  try {
    const raw = storage?.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Data>;
      return {
        items: (parsed.items ?? []).map(migrateItem),
        shopping: parsed.shopping ?? [],
        settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
        products: parsed.products ?? {},
      };
    }
  } catch {
    // Corrupt or unavailable storage: start fresh rather than crash.
  }
  return { items: [], shopping: [], settings: DEFAULT_SETTINGS, products: {} };
}

// One copy of the data for the whole app. Every change is written to storage
// immediately, inside the action, so nothing depends on render timing.
let current: Data = load();
const listeners = new Set<() => void>();

function commit(update: (d: Data) => Data) {
  const next = update(current);
  if (next === current) return;
  current = next;
  try {
    storage?.setItem(KEY, JSON.stringify(current));
  } catch {
    // Storage full or unavailable; keep working in memory.
  }
  listeners.forEach(l => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const snapshot = () => current;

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
    dateKind: x.dateKind ?? defaultDateKind(x.name, x.category),
    printedDate: x.printedDate ?? addDays(today, 3),
    openedOn: x.openedOn,
    openedDays: x.openedOn ? (x.openedDays ?? openedDaysFor(x.name, x.category)) : undefined,
    frozenOn: x.place === 'freezer' ? today : undefined,
    addedOn: today,
    status: 'active',
  });
}

/** Fields the item screen may change directly. */
export type ItemPatch = Partial<Pick<Item, 'name' | 'count' | 'dateKind' | 'printedDate' | 'openedOn' | 'openedDays'>>;

type Store = Data & {
  today: ISODate;
  draft: Draft;
  setDraft: (patch: Partial<Draft> | ((d: Draft) => Draft)) => void;
  resetDraft: (patch?: Partial<Draft>) => void;
  addItems: (drafts: Draft[]) => void;
  updateItem: (id: string, patch: ItemPatch) => void;
  moveItem: (id: string, place: Place) => void;
  consumeOne: (id: string) => void;
  /** Give food more days by extending whatever currently sets its date. */
  extendItem: (id: string, days: number) => void;
  markItem: (id: string, status: Exclude<ItemStatus, 'active'>) => void;
  replaceItem: (item: Item) => void;
  deleteItem: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  addShopping: (name: string) => void;
  toggleShopping: (id: string) => void;
  removeShopping: (id: string) => void;
  clearDoneShopping: () => void;
  resetAll: () => void;
  /** A short confirmation shown once on the home screen, e.g. "Saved yogurt". */
  notice: string | null;
  showNotice: (text: string | null) => void;
};

const StoreContext = createContext<Store | null>(null);

const mapItem = (id: string, fn: (i: Item) => Item) =>
  commit(d => ({ ...d, items: d.items.map(i => (i.id === id ? fn(i) : i)) }));

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const data = useSyncExternalStore(subscribe, snapshot, snapshot);
  const [draft, setDraftState] = useState<Draft>(EMPTY_DRAFT);
  const [today, setToday] = useState(todayISO());
  const [notice, showNotice] = useState<string | null>(null);

  // Roll "today" over at midnight while the app stays open.
  useEffect(() => {
    const id = setInterval(() => {
      const t = todayISO();
      setToday(prev => (prev === t ? prev : t));
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  const setDraft = useCallback((patch: Partial<Draft> | ((d: Draft) => Draft)) => {
    setDraftState(d => (typeof patch === 'function' ? patch(d) : { ...d, ...patch }));
  }, []);
  const resetDraft = useCallback((patch?: Partial<Draft>) => setDraftState({ ...EMPTY_DRAFT, ...patch }), []);

  const addItems = useCallback((drafts: Draft[]) => {
    const t = todayISO();
    commit(d => {
      const added = drafts.map(x => itemFromDraft(x, t));
      const products = { ...d.products };
      // Remember scanned products so the next scan is instant and works offline.
      for (const it of added) {
        if (!it.barcode) continue;
        products[it.barcode] = {
          name: it.name,
          brand: it.brand,
          quantity: it.quantity,
          category: it.category,
          place: it.place,
          imageUrl: it.imageUrl,
          dateKind: it.dateKind,
          shelfDays: Math.max(0, daysBetween(t, it.printedDate)),
        };
      }
      return { ...d, items: [...d.items, ...added], products };
    });
  }, []);

  const updateItem = useCallback((id: string, patch: ItemPatch) => {
    mapItem(id, i => {
      const next: Item = { ...i, ...patch };
      if ('openedOn' in patch) {
        // Turning "opened" on picks a sensible number of days; turning it off clears them.
        next.openedDays = patch.openedOn ? (patch.openedDays ?? i.openedDays ?? openedDaysFor(i.name, i.category)) : undefined;
      }
      return withExpiry(next);
    });
  }, []);

  const moveItem = useCallback((id: string, place: Place) => {
    const t = todayISO();
    mapItem(id, i => {
      if (i.place === place) return i;
      if (place === 'freezer') return withExpiry({ ...i, place, frozenOn: t, thawedOn: undefined, thawDays: undefined });
      if (i.place === 'freezer' && i.frozenOn && i.expiryReason === 'frozen') {
        // Out of the freezer: it's thawing now and should be eaten soon.
        // (Food frozen after its date never got extended, so it keeps its old date.)
        return withExpiry({ ...i, place, frozenOn: undefined, thawedOn: t, thawDays: thawDaysFor(i.name, i.category) });
      }
      return withExpiry({ ...i, place, frozenOn: undefined });
    });
  }, []);

  const extendItem = useCallback((id: string, days: number) => {
    mapItem(id, i => {
      switch (i.expiryReason) {
        case 'opened':
          // Also move the pack date if it would otherwise cap the new date.
          return withExpiry({
            ...i,
            openedDays: (i.openedDays ?? 0) + days,
            printedDate: i.printedDate < addDays(i.expiresOn, days) ? addDays(i.expiresOn, days) : i.printedDate,
          });
        case 'thawed':
          return withExpiry({ ...i, thawDays: (i.thawDays ?? 2) + days });
        case 'frozen':
          return withExpiry({ ...i, frozenOn: addDays(i.frozenOn!, days) });
        default:
          return withExpiry({ ...i, printedDate: addDays(i.printedDate, days) });
      }
    });
  }, []);

  const consumeOne = useCallback((id: string) => {
    const t = todayISO();
    mapItem(id, i => (i.count > 1 ? { ...i, count: i.count - 1 } : { ...i, status: 'used', closedOn: t }));
  }, []);

  const markItem = useCallback((id: string, status: Exclude<ItemStatus, 'active'>) => {
    const t = todayISO();
    mapItem(id, i => ({ ...i, status, closedOn: t }));
  }, []);

  const replaceItem = useCallback((item: Item) => mapItem(item.id, () => item), []);

  const deleteItem = useCallback((id: string) => {
    commit(d => ({ ...d, items: d.items.filter(i => i.id !== id) }));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    commit(d => ({ ...d, settings: { ...d.settings, ...patch } }));
  }, []);

  const addShopping = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    commit(d =>
      d.shopping.some(s => !s.done && s.name.toLowerCase() === clean.toLowerCase())
        ? d
        : { ...d, shopping: [{ id: newId(), name: clean, done: false }, ...d.shopping] },
    );
  }, []);
  const toggleShopping = useCallback((id: string) => {
    commit(d => ({ ...d, shopping: d.shopping.map(s => (s.id === id ? { ...s, done: !s.done } : s)) }));
  }, []);
  const removeShopping = useCallback((id: string) => {
    commit(d => ({ ...d, shopping: d.shopping.filter(s => s.id !== id) }));
  }, []);
  const clearDoneShopping = useCallback(() => {
    commit(d => ({ ...d, shopping: d.shopping.filter(s => !s.done) }));
  }, []);

  const resetAll = useCallback(() => {
    commit(() => ({ items: [], shopping: [], settings: DEFAULT_SETTINGS, products: {} }));
    setDraftState(EMPTY_DRAFT);
  }, []);

  const value = useMemo<Store>(
    () => ({
      ...data,
      today,
      draft,
      setDraft,
      resetDraft,
      addItems,
      updateItem,
      moveItem,
      consumeOne,
      extendItem,
      markItem,
      replaceItem,
      deleteItem,
      updateSettings,
      addShopping,
      toggleShopping,
      removeShopping,
      clearDoneShopping,
      resetAll,
      notice,
      showNotice,
    }),
    [data, today, draft, setDraft, resetDraft, addItems, updateItem, moveItem, consumeOne, extendItem, markItem, replaceItem, deleteItem, updateSettings, addShopping, toggleShopping, removeShopping, clearDoneShopping, resetAll, notice],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}

export function activeItems(items: Item[]): Item[] {
  return items
    .filter(i => i.status === 'active')
    .sort((a, b) => (a.expiresOn === b.expiresOn ? a.name.localeCompare(b.name) : a.expiresOn < b.expiresOn ? -1 : 1));
}

/** The remembered product for a barcode, if this phone has seen it before. */
export function savedProduct(barcode: string): SavedProduct | undefined {
  return current.products[barcode];
}
