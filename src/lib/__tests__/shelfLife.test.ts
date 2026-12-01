import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMMON_FOODS, PLACES, canFreeze } from '../shelfLife';
import { addDays, isValidISO, todayISO } from '../dates';

test('quick-add foods are sensible', () => {
  const places = PLACES.map(p => p.key);
  const names = COMMON_FOODS.map(f => f.name.toLowerCase());
  assert.equal(new Set(names).size, names.length, 'no duplicate names');
  for (const f of COMMON_FOODS) {
    assert.ok(f.days > 0 && Number.isInteger(f.days), f.name);
    assert.ok(places.includes(f.place), f.name);
  }
});

test('freezing is suggested only for food that freezes well', () => {
  for (const name of ['Chicken', 'Mince', 'Bread', 'Leftover curry', 'Salmon fillets']) assert.equal(canFreeze(name), true, name);
  for (const name of ['Salad', 'Eggs', 'Greek yogurt', 'Bananas', 'Cucumber', 'Single cream']) assert.equal(canFreeze(name), false, name);
  assert.equal(canFreeze('Peas', 'Frozen'), false, 'already frozen food');
});

test('whole words only: "eggplant" is not eggs', () => {
  assert.equal(canFreeze('Eggplant'), true);
});

test('date helpers handle edge days', () => {
  assert.equal(addDays('2028-02-28', 1), '2028-02-29'); // leap year
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(isValidISO('2026-02-29'), false);
  assert.equal(isValidISO('2028-02-29'), true);
  assert.equal(isValidISO('26-12-01'), false);
  assert.equal(todayISO(new Date(2026, 11, 1, 23, 59)), '2026-12-01'); // local day, not UTC
});
