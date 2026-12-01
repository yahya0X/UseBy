import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeExpiry, expiredMessage } from '../describe';
import { migrateItem, movedTo } from '../model';

const TODAY = '2026-12-01';
const item = (printedDate: string) => migrateItem({ id: 'x', name: 'Milk', place: 'fridge', printedDate, count: 1, status: 'active', addedOn: TODAY }, TODAY);

test('nothing to warn about on or before the date', () => {
  assert.equal(expiredMessage(item(TODAY), TODAY), null);
  assert.equal(expiredMessage(item('2026-12-05'), TODAY), null);
});

test('past the date says how long ago', () => {
  assert.deepEqual(expiredMessage(item('2026-11-30'), TODAY), {
    text: 'Past its date (yesterday). If in doubt, throw it out.',
    short: 'Past its date',
  });
  assert.equal(expiredMessage(item('2026-11-26'), TODAY)!.text, 'Past its date (5 days ago). If in doubt, throw it out.');
});

test('explains where the date comes from', () => {
  assert.equal(describeExpiry(item('2026-12-10')), 'The date printed on the pack.');
  assert.equal(describeExpiry(movedTo(item('2026-12-10'), 'freezer', TODAY)), 'Frozen on 1 Dec; keeps about 3 months in the freezer. Pack date: 10 Dec.');
  assert.equal(
    describeExpiry(movedTo(item('2026-11-28'), 'freezer', TODAY)),
    'It was already past its date when it went in the freezer, so freezing doesn’t extend it.',
  );
});
