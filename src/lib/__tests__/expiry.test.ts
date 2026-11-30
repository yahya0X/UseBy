import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeExpiry } from '../expiry';
import { canFreeze } from '../shelfLife';

test('printed date is used when nothing else applies', () => {
  assert.deepEqual(computeExpiry({ printedDate: '2026-12-14', place: 'fridge' }), { date: '2026-12-14', reason: 'printed' });
});

test('freezer pauses the date; taking it out goes back to the pack date', () => {
  // Peas, pack date 10 Dec, frozen 30 Nov: about 3 months.
  assert.deepEqual(computeExpiry({ printedDate: '2026-12-10', place: 'freezer', frozenOn: '2026-11-30' }), {
    date: '2027-02-28',
    reason: 'frozen',
  });
  // Out of the freezer: back to the pack date, never earlier.
  assert.deepEqual(computeExpiry({ printedDate: '2026-12-10', place: 'fridge' }), { date: '2026-12-10', reason: 'printed' });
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
});

test('freezing is suggested only for food that freezes well', () => {
  assert.equal(canFreeze('Chicken'), true);
  assert.equal(canFreeze('Salad'), false);
});
