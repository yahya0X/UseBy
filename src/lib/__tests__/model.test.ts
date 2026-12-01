import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  activeItems,
  extendedBy,
  groupItems,
  itemFromDraft,
  makeBackup,
  migrateItem,
  movedTo,
  normalizeData,
  parseBackup,
  rememberProducts,
  usedOne,
  withShoppingAdded,
  NOT_A_BACKUP,
} from '../model';
import type { Data, Item } from '../store';

const TODAY = '2026-12-01'; // a Tuesday

/** A saved item with sensible defaults; override what the test cares about. */
function item(over: Partial<Item> = {}): Item {
  return migrateItem({ id: 'x', name: 'Milk', place: 'fridge', printedDate: '2026-12-10', count: 1, status: 'active', addedOn: TODAY, ...over }, TODAY);
}

describe('adding food', () => {
  test('a draft becomes an item with the pack date', () => {
    const it = itemFromDraft({ name: '  Greek yogurt ', place: 'fridge', count: 2, printedDate: '2026-12-08' }, TODAY);
    assert.equal(it.name, 'Greek yogurt');
    assert.equal(it.count, 2);
    assert.equal(it.expiresOn, '2026-12-08');
    assert.equal(it.expiryReason, 'printed');
    assert.equal(it.status, 'active');
    assert.equal(it.addedOn, TODAY);
    assert.equal(it.frozenOn, undefined);
  });

  test('blank name, zero count and missing date get safe defaults', () => {
    const it = itemFromDraft({ name: '   ', place: 'pantry', count: 0 }, TODAY);
    assert.equal(it.name, 'Unnamed item');
    assert.equal(it.count, 1);
    assert.equal(it.printedDate, '2026-12-04'); // today + 3
  });

  test('added straight to the freezer counts as frozen today', () => {
    const it = itemFromDraft({ name: 'Mince', place: 'freezer', count: 1, printedDate: '2026-12-03' }, TODAY);
    assert.equal(it.frozenOn, TODAY);
    assert.equal(it.expiresOn, '2027-03-01'); // 90 days
    assert.equal(it.expiryReason, 'frozen');
  });

  test('each new item gets its own id', () => {
    const a = itemFromDraft({ name: 'A', place: 'fridge', count: 1 }, TODAY);
    const b = itemFromDraft({ name: 'B', place: 'fridge', count: 1 }, TODAY);
    assert.notEqual(a.id, b.id);
  });
});

describe('moving between places', () => {
  test('into the freezer: about 3 months from today', () => {
    const frozen = movedTo(item(), 'freezer', TODAY);
    assert.equal(frozen.frozenOn, TODAY);
    assert.equal(frozen.expiresOn, '2027-03-01');
  });

  test('out of the freezer: back to the pack date', () => {
    const back = movedTo(movedTo(item(), 'freezer', TODAY), 'fridge', '2026-12-05');
    assert.equal(back.frozenOn, undefined);
    assert.equal(back.expiresOn, '2026-12-10');
    assert.equal(back.expiryReason, 'printed');
  });

  test('moving to the same place changes nothing', () => {
    const it = item();
    assert.equal(movedTo(it, 'fridge', TODAY), it);
  });

  test('food already past its date is not extended by freezing', () => {
    const frozen = movedTo(item({ printedDate: '2026-11-28' }), 'freezer', TODAY);
    assert.equal(frozen.expiresOn, '2026-11-28');
    assert.equal(frozen.expiryReason, 'printed');
  });

  test('fridge to pantry keeps the date', () => {
    assert.equal(movedTo(item(), 'pantry', TODAY).expiresOn, '2026-12-10');
  });
});

describe('giving food more days', () => {
  test('moves the pack date for normal food', () => {
    const it = extendedBy(item(), 3);
    assert.equal(it.printedDate, '2026-12-13');
    assert.equal(it.expiresOn, '2026-12-13');
  });

  test('moves the freezer date for frozen food, keeping the pack date', () => {
    const it = extendedBy(movedTo(item(), 'freezer', TODAY), 7);
    assert.equal(it.printedDate, '2026-12-10');
    assert.equal(it.expiresOn, '2027-03-08');
  });

  test('+1 day on expired food in the freezer adds exactly one day', () => {
    // Went in the freezer after its date, so freezing never applied.
    const expiredInFreezer = movedTo(item({ printedDate: '2026-11-28' }), 'freezer', TODAY);
    const it = extendedBy(expiredInFreezer, 1);
    assert.equal(it.expiresOn, '2026-11-29', 'should not suddenly jump 3 months');
  });

  test('if extra days show the date was really after the freezing day, freezing counts', () => {
    // Entered as 28 Nov, frozen 1 Dec. +1 week says the real date was 5 Dec, so it went in
    // the freezer in time and gets the freezer's 3 months.
    const expiredInFreezer = movedTo(item({ printedDate: '2026-11-28' }), 'freezer', TODAY);
    const it = extendedBy(expiredInFreezer, 7);
    assert.equal(it.printedDate, '2026-12-05');
    assert.equal(it.expiresOn, '2027-03-01');
    assert.equal(it.expiryReason, 'frozen');
  });
});

describe('using food', () => {
  test('using one of several keeps the rest', () => {
    const it = usedOne(item({ count: 3 }), TODAY);
    assert.equal(it.count, 2);
    assert.equal(it.status, 'active');
  });

  test('using the last one closes it', () => {
    const it = usedOne(item({ count: 1 }), TODAY);
    assert.equal(it.status, 'used');
    assert.equal(it.closedOn, TODAY);
  });
});

describe('list order and grouping', () => {
  test('active items only, soonest first, then by name', () => {
    const list = activeItems([
      item({ id: '1', name: 'Yogurt', printedDate: '2026-12-05' }),
      item({ id: '2', name: 'Bread', printedDate: '2026-12-03' }),
      item({ id: '3', name: 'Apples', printedDate: '2026-12-05' }),
      item({ id: '4', name: 'Ham', printedDate: '2026-12-02', status: 'used' }),
    ]);
    assert.deepEqual(list.map(i => i.name), ['Bread', 'Apples', 'Yogurt']);
  });

  test('groups: past, today, tomorrow, weekdays, later', () => {
    const items = activeItems([
      item({ id: 'a', name: 'Ham', printedDate: '2026-11-29' }),
      item({ id: 'b', name: 'Milk', printedDate: TODAY }),
      item({ id: 'c', name: 'Bread', printedDate: '2026-12-02' }),
      item({ id: 'd', name: 'Eggs', printedDate: '2026-12-04' }),
      item({ id: 'e', name: 'Cheese', printedDate: '2026-12-07' }), // 6 days: still a weekday group
      item({ id: 'f', name: 'Jam', printedDate: '2026-12-08' }), // 7 days: later
    ]);
    const groups = groupItems(items, TODAY);
    assert.deepEqual(
      groups.map(g => [g.title, g.items.map(i => i.name)]),
      [
        ['Past its date', ['Ham']],
        ['Today', ['Milk']],
        ['Tomorrow', ['Bread']],
        ['Friday', ['Eggs']],
        ['Monday', ['Cheese']],
        ['Later', ['Jam']],
      ],
    );
    assert.equal(groups[0].tone, 'danger');
    assert.equal(groups.find(g => g.title === 'Friday')!.sub, 'in 3 days');
  });

  test('empty list has no groups', () => {
    assert.deepEqual(groupItems([], TODAY), []);
  });
});

describe('shopping list', () => {
  test('adds trimmed names to the top', () => {
    const list = withShoppingAdded([{ id: '1', name: 'Eggs', done: false }], '  Milk ');
    assert.deepEqual(list.map(s => s.name), ['Milk', 'Eggs']);
  });

  test('ignores blanks and duplicates (any case)', () => {
    const start = [{ id: '1', name: 'Milk', done: false }];
    assert.equal(withShoppingAdded(start, '   '), start);
    assert.equal(withShoppingAdded(start, 'milk'), start);
  });

  test('can add again once the old one is ticked off', () => {
    assert.equal(withShoppingAdded([{ id: '1', name: 'Milk', done: true }], 'Milk').length, 2);
  });
});

describe('remembered products', () => {
  test('remembers scanned products with their shelf life', () => {
    const added = [item({ barcode: '5000112637922', printedDate: '2026-12-08' }), item({ id: 'y', barcode: undefined })];
    const products = rememberProducts({}, added, TODAY);
    assert.deepEqual(Object.keys(products), ['5000112637922']);
    assert.equal(products['5000112637922'].shelfDays, 7);
  });

  test('a past date never gives negative shelf life', () => {
    const products = rememberProducts({}, [item({ barcode: '1', printedDate: '2026-11-20' })], TODAY);
    assert.equal(products['1'].shelfDays, 0);
  });
});

describe('saved data and old versions', () => {
  test('old items with only expiresOn keep that date', () => {
    const it = migrateItem({ id: 'o', name: 'Old', expiresOn: '2026-12-09' } as Partial<Item>, TODAY);
    assert.equal(it.printedDate, '2026-12-09');
    assert.equal(it.expiresOn, '2026-12-09');
    assert.equal(it.place, 'fridge');
    assert.equal(it.count, 1);
    assert.equal(it.status, 'active');
  });

  test('removed features (opened, thaw, date type) are ignored', () => {
    const raw = { id: 'p', name: 'Peas', printedDate: '2026-12-10', openedOn: '2026-11-30', openedDays: 2, thawedOn: TODAY, dateKind: 'use_by' };
    const it = migrateItem(raw as Partial<Item>, TODAY);
    assert.equal(it.expiresOn, '2026-12-10');
    assert.equal('openedOn' in it, false);
    assert.equal('thawedOn' in it, false);
  });

  test('a freezer date on food outside the freezer is dropped', () => {
    const it = migrateItem({ id: 'q', name: 'Fish', place: 'fridge', printedDate: '2026-12-03', frozenOn: '2026-11-01' }, TODAY);
    assert.equal(it.frozenOn, undefined);
    assert.equal(it.expiresOn, '2026-12-03');
  });

  test('missing settings are filled with defaults', () => {
    const data = normalizeData({ settings: { onboarded: true } as Data['settings'] });
    assert.equal(data.settings.onboarded, true);
    assert.equal(data.settings.reminderHour, 18);
    assert.equal(data.settings.reminderMinute, 0);
    assert.deepEqual(data.items, []);
  });
});

describe('backup files', () => {
  const data: Data = normalizeData({
    items: [item({ name: 'Peas' }), item({ id: 'z', name: 'Ham', status: 'tossed' })],
    shopping: [{ id: 's', name: 'Milk', done: false }],
    settings: { reminderHour: 7, reminderMinute: 45 } as Data['settings'],
  });

  test('save then restore gives the same list back', () => {
    const res = parseBackup(makeBackup(data, new Date('2026-12-01T10:00:00Z')));
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.deepEqual(res.data.items, data.items);
    assert.deepEqual(res.data.shopping, data.shopping);
    assert.equal(res.data.settings.reminderHour, 7);
    assert.equal(res.data.settings.reminderMinute, 45);
  });

  test('restoring marks onboarding as done', () => {
    const res = parseBackup(makeBackup({ ...data, settings: { ...data.settings, onboarded: false } }));
    assert.equal(res.ok && res.data.settings.onboarded, true);
  });

  test('the file says what it is', () => {
    const file = JSON.parse(makeBackup(data, new Date('2026-12-01T10:00:00Z')));
    assert.equal(file.app, 'useby');
    assert.equal(file.version, 1);
    assert.equal(file.exportedAt, '2026-12-01T10:00:00.000Z');
  });

  test('rejects files that are not UseBy backups', () => {
    for (const text of ['', 'not json', 'null', '42', '"text"', '[]', '{"hello":1}', '{"app":"other","data":{"items":[]}}', '{"app":"useby"}', '{"app":"useby","data":{"items":"no"}}']) {
      assert.deepEqual(parseBackup(text), { ok: false, error: NOT_A_BACKUP }, text);
    }
  });

  test('old items inside a backup are brought up to date', () => {
    const text = JSON.stringify({ app: 'useby', version: 1, data: { items: [{ id: 'o', name: 'Old', expiresOn: '2026-12-09' }] } });
    const res = parseBackup(text);
    assert.equal(res.ok && res.data.items[0].printedDate, '2026-12-09');
  });
});
