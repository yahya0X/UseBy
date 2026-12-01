// App state: items, shopping list, settings and remembered products, saved on
// the phone. expo-sqlite's localStorage is backed by SQLite on iOS/Android and
// is the browser's own localStorage on web. No account, nothing synced.

import 'expo-sqlite/localStorage/install';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { todayISO, type ISODate } from './dates';
import { type ExpiryReason } from './expiry';
import {
  DEFAULT_SETTINGS,
  extendedBy,
  itemFromDraft,
  makeBackup,
  movedTo,
  normalizeData,
  parseBackup,
  rememberProducts,
  usedOne,
  withExpiry,
  withShoppingAdded,
} from './model';
import { type Place } from './shelfLife';

// Kept here so screens can keep importing them from the store.
export { activeItems, itemFromDraft, withExpiry } from './model';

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
  /** The date on the pack (or the estimate for fresh food). Never overwritten by rules. */
  printedDate: ISODate;
  frozenOn?: ISODate;
  /** The real date after the freezer rule. Derived, kept for sorting. */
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
  /** Days between adding it and its printed date last time. */
  shelfDays?: number;
};

export type Settings = {
  onboarded: boolean;
  places: Place[];
  /** Hour (0-23) of the daily digest, or null when reminders are off. */
  reminderHour: number | null;
  /** Minute (0-59) of the daily digest. */
  reminderMinute: number;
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
  printedDate?: ISODate;
  count: number;
  /** Shelf life remembered from the last time this barcode was added. */
  rememberedDays?: number;
};

export type Data = {
  items: Item[];
  shopping: ShoppingItem[];
  settings: Settings;
  products: Record<string, SavedProduct>;
};

const KEY = 'useby:v1';
export const EMPTY_DRAFT: Draft = { name: '', place: 'fridge', count: 1 };

type Storage = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
const storage = (globalThis as unknown as { localStorage?: Storage }).localStorage;

function load(): Data {
  try {
    const raw = storage?.getItem(KEY);
    if (raw) return normalizeData(JSON.parse(raw) as Partial<Data>);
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

/* ---------- Backup ---------- */

/** Everything on this phone as the text of a backup file. */
export function backupText(): string {
  return makeBackup(current);
}

export type RestoreResult = { ok: true; items: number } | { ok: false; error: string };

/** Replace everything on this phone with a backup file's contents. */
export function restoreBackup(text: string): RestoreResult {
  const res = parseBackup(text);
  if (!res.ok) return res;
  commit(() => res.data);
  return { ok: true, items: res.data.items.filter(i => i.status === 'active').length };
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const snapshot = () => current;

/** Fields the item screen may change directly. */
export type ItemPatch = Partial<Pick<Item, 'name' | 'count' | 'printedDate'>>;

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
      return { ...d, items: [...d.items, ...added], products: rememberProducts(d.products, added, t) };
    });
  }, []);

  const updateItem = useCallback((id: string, patch: ItemPatch) => {
    mapItem(id, i => withExpiry({ ...i, ...patch }));
  }, []);

  const moveItem = useCallback((id: string, place: Place) => {
    const t = todayISO();
    mapItem(id, i => movedTo(i, place, t));
  }, []);

  const extendItem = useCallback((id: string, days: number) => {
    mapItem(id, i => extendedBy(i, days));
  }, []);

  const consumeOne = useCallback((id: string) => {
    const t = todayISO();
    mapItem(id, i => usedOne(i, t));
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
    commit(d => {
      const shopping = withShoppingAdded(d.shopping, name);
      return shopping === d.shopping ? d : { ...d, shopping };
    });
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

/** The remembered product for a barcode, if this phone has seen it before. */
export function savedProduct(barcode: string): SavedProduct | undefined {
  return current.products[barcode];
}
