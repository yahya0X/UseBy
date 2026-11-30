import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeExpiry } from '../expiry';
import { canBeOpened, canFreeze, defaultDateKind, openedDaysFor } from '../shelfLife';

test('printed date is used when nothing else applies', () => {
  assert.deepEqual(computeExpiry({ printedDate: '2026-12-14', place: 'fridge' }), { date: '2026-12-14', reason: 'printed' });
});

test('opening shortens the date, counted from the day it was opened', () => {
  // Opened 3 days ago with 5 days to keep: earlier than the pack date.
  assert.deepEqual(
    computeExpiry({ printedDate: '2026-12-14', place: 'fridge', openedOn: '2026-11-27', openedDays: 5 }),
    { date: '2026-12-02', reason: 'opened' },
  );
  // Opening never extends past the printed date.
  assert.deepEqual(
    computeExpiry({ printedDate: '2026-12-01', place: 'fridge', openedOn: '2026-11-30', openedDays: 5 }),
    { date: '2026-12-01', reason: 'printed' },
  );
});

test('freezer pauses, thawing restarts the clock', () => {
  assert.deepEqual(computeExpiry({ printedDate: '2026-12-01', place: 'freezer', frozenOn: '2026-11-30' }), {
    date: '2027-02-28',
    reason: 'frozen',
  });
  // Printed date passed while frozen; after thawing it gets a fresh short window.
  assert.deepEqual(
    computeExpiry({ printedDate: '2026-12-01', place: 'fridge', thawedOn: '2027-01-10', thawDays: 1 }),
    { date: '2027-01-11', reason: 'thawed' },
  );
});

test('thawing: best before goes back to its pack date, use by gets the short window', () => {
  // Peas, best before 10 Dec, frozen then thawed on 30 Nov: back to 10 Dec, not 2 Dec.
  assert.deepEqual(
    computeExpiry({ printedDate: '2026-12-10', place: 'fridge', dateKind: 'best_before', thawedOn: '2026-11-30', thawDays: 2 }),
    { date: '2026-12-10', reason: 'printed' },
  );
  // Same, but the pack date passed while it was frozen: the short window applies.
  assert.deepEqual(
    computeExpiry({ printedDate: '2026-12-10', place: 'fridge', dateKind: 'best_before', thawedOn: '2027-01-20', thawDays: 2 }),
    { date: '2027-01-22', reason: 'thawed' },
  );
  // Chicken (use by 10 Dec) thawed on 30 Nov: eat within 1 day, safety first.
  assert.deepEqual(
    computeExpiry({ printedDate: '2026-12-10', place: 'fridge', dateKind: 'use_by', thawedOn: '2026-11-30', thawDays: 1 }),
    { date: '2026-12-01', reason: 'thawed' },
  );
});

test('freezing food already past its date does not extend it', () => {
  // Use-by was yesterday; putting it in the freezer today changes nothing.
  assert.deepEqual(computeExpiry({ printedDate: '2026-11-29', place: 'freezer', frozenOn: '2026-11-30' }), {
    date: '2026-11-29',
    reason: 'printed',
  });
  // Frozen on its last day still counts.
  assert.deepEqual(computeExpiry({ printedDate: '2026-11-30', place: 'freezer', frozenOn: '2026-11-30' }), {
    date: '2027-02-28',
    reason: 'frozen',
  });
  // Opened food whose opened-window ran out before freezing isn't extended either.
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

test('opened, freezing and date type only where they make sense', () => {
  assert.equal(canBeOpened('Bananas'), false);
  assert.equal(canBeOpened('Eggs'), false);
  assert.equal(canBeOpened('Leftovers'), false);
  assert.equal(canBeOpened('Greek yogurt', 'Dairy'), true);
  assert.equal(canBeOpened('Peas', 'Frozen'), true); // a bag of peas can be opened
  assert.equal(canBeOpened('Spinach'), true);
  assert.equal(canFreeze('Chicken'), true);
  assert.equal(canFreeze('Salad'), false);
  assert.equal(defaultDateKind('Chicken'), 'use_by');
  assert.equal(defaultDateKind('Ham', 'Meat'), 'use_by');
  assert.equal(defaultDateKind('Greek yogurt', 'Dairy'), 'best_before');
});
