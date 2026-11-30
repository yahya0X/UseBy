import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  daysBetween,
  dayKey,
  formatLong,
  parsePrintedDate,
  relativeLabel,
} from '../dates.ts';

const TODAY = '2026-11-30'; // a Monday

test('day maths', () => {
  assert.equal(addDays(TODAY, 3), '2026-12-03');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween(TODAY, '2026-12-03'), 3);
  assert.equal(daysBetween('2026-12-03', TODAY), -3);
  // Across the European DST change (29 Mar 2026) still whole days
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
});

test('weekday keys and labels', () => {
  assert.equal(dayKey(TODAY), 'mon');
  assert.equal(dayKey('2026-12-03'), 'thu');
  assert.equal(formatLong('2026-12-03'), 'Thursday 3 Dec');
  assert.equal(relativeLabel(TODAY, TODAY), 'Today');
  assert.equal(relativeLabel('2026-12-01', TODAY), 'Tomorrow');
  assert.equal(relativeLabel('2026-12-03', TODAY), 'In 3 days');
  assert.equal(relativeLabel('2026-11-29', TODAY), 'Expired yesterday');
  assert.equal(relativeLabel('2026-11-26', TODAY), 'Expired 4 days ago');
});

test('parses dot-matrix style dates', () => {
  assert.equal(parsePrintedDate('BEST BEFORE\n03 DEC 26\nL4471 09:12', TODAY), '2026-12-03');
  assert.equal(parsePrintedDate('BB 03DEC2026', TODAY), '2026-12-03');
  assert.equal(parsePrintedDate('Use by 3 Dec 2026', TODAY), '2026-12-03');
  assert.equal(parsePrintedDate('EXP DEC 03 2026', TODAY), '2026-12-03');
});

test('parses numeric dates', () => {
  assert.equal(parsePrintedDate('EXP 2026-12-03', TODAY), '2026-12-03');
  assert.equal(parsePrintedDate('BB 03/12/2026', TODAY), '2026-12-03');
  assert.equal(parsePrintedDate('BB 03.12.26', TODAY), '2026-12-03');
  assert.equal(parsePrintedDate('BB 12/03/26', TODAY, 'MDY'), '2026-12-03');
  assert.equal(parsePrintedDate('BB 25/12/2026', TODAY, 'MDY'), '2026-12-25'); // 25 can only be a day
});

test('month-only dates mean end of month', () => {
  assert.equal(parsePrintedDate('BEST BEFORE END DEC 2026', TODAY), '2026-12-31');
  assert.equal(parsePrintedDate('BBE 02/2027', TODAY), '2027-02-28');
});

test('prefers the date after a keyword and ignores implausible ones', () => {
  // Packed date first, best-before second
  assert.equal(parsePrintedDate('PACKED 20/11/2026 BEST BEFORE 05/12/2026', TODAY), '2026-12-05');
  assert.equal(parsePrintedDate('BATCH 1998-01-01 EXP 2027-06-30', TODAY), '2027-06-30');
  assert.equal(parsePrintedDate('no date here', TODAY), null);
  assert.equal(parsePrintedDate('31/02/2027', TODAY), null); // not a real day
});
