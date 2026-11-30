import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeExpiry } from '../expiry';
import { canFreeze, openedDaysFor } from '../shelfLife';

test('printed date is used when nothing else applies', () => {
  assert.deepEqual(computeExpiry({ printedDate: '2026-12-14', place: 'fridge' }), { date: '2026-12-14', reason: 'printed' });
});

test('opened: eat within N days of opening, or by the pack date if sooner', () => {
  // Opened 3 days ago with 5 days to eat it: earlier than the pack date.
  assert.deepEqual(
    computeExpiry({ printedDate: '2026-12-14', place: 'fridge', openedOn: '2026-11-27', openedDays: 5 }),
    { date: '2026-12-02', reason: 'opened' },
  );
  // Opening never pushes it past the pack date.
  assert.deepEqual(
    computeExpiry({ printedDate: '2026-12-01', place: 'fridge', openedOn: '2026-11-30', openedDays: 5 }),
    { date: '2026-12-01', reason: 'printed' },
  );
  // Opened days without an opened date are ignored.
  assert.deepEqual(computeExpiry({ printedDate: '2026-12-14', place: 'fridge', openedDays: 2 }), { date: '2026-12-14', reason: 'printed' });
});

test('freezer pauses the date; taking it out goes back to the normal rules', () => {
  // Peas, pack date 10 Dec, frozen 30 Nov: about 3 months.
  assert.deepEqual(computeExpiry({ printedDate: '2026-12-10', place: 'freezer', frozenOn: '2026-11-30' }), {
    date: '2027-02-28',
    reason: 'frozen',
  });
  // Out of the freezer: back to the pack date, never earlier.
  assert.deepEqual(computeExpiry({ printedDate: '2026-12-10', place: 'fridge' }), { date: '2026-12-10', reason: 'printed' });
  // Opened peas out of the freezer: opened rule applies again.
  assert.deepEqual(
    computeExpiry({ printedDate: '2026-12-10', place: 'fridge', openedOn: '2026-11-30', openedDays: 2 }),
    { date: '2026-12-02', reason: 'opened' },
  );
  // Opened peas still in the freezer: the freezer wins.
  assert.deepEqual(
    computeExpiry({ printedDate: '2026-12-10', place: 'freezer', frozenOn: '2026-11-30', openedOn: '2026-11-30', openedDays: 2 }),
    { date: '2027-02-28', reason: 'frozen' },
  );
});

test('freezing food already past its date does not extend it', () => {
  // Date was yesterday; putting it in the freezer today changes nothing.
  assert.deepEqual(computeExpiry({ printedDate: '2026-11-29', place: 'freezer', frozenOn: '2026-11-30' }), {
    date: '2026-11-29',
    reason: 'printed',
  });
  // Frozen on its last day still counts.
  assert.deepEqual(computeExpiry({ printedDate: '2026-11-30', place: 'freezer', frozenOn: '2026-11-30' }), {
    date: '2027-02-28',
    reason: 'frozen',
  });
  // Opened food whose window ran out before freezing isn't extended either.
  assert.deepEqual(
    computeExpiry({ printedDate: '2026-12-20', place: 'freezer', openedOn: '2026-11-20', openedDays: 5, frozenOn: '2026-11-30' }),
    { date: '2026-11-25', reason: 'opened' },
  );
});

test('opened days use category first and whole words', () => {
  assert.equal(openedDaysFor('Milk chocolate'), 30); // not milk
  assert.equal(openedDaysFor('Milk chocolate', 'Cupboard'), 30);
  assert.equal(openedDaysFor('Semi-skimmed milk'), 5);
  assert.equal(openedDaysFor('Greek yogurt', 'Dairy'), 5);
  assert.equal(openedDaysFor('Cheddar cheese', 'Dairy'), 10);
  assert.equal(openedDaysFor('Ham slices', 'Meat'), 2);
  assert.equal(openedDaysFor('Tomato pasta sauce', 'Cupboard'), 5);
});

test('freezing is suggested only for food that freezes well', () => {
  assert.equal(canFreeze('Chicken'), true);
  assert.equal(canFreeze('Salad'), false);
});
