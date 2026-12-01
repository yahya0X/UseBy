import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { digestFor, parseTime, planReminders, timeLabel, REMINDER_HORIZON_DAYS } from '../reminderPlan';
import { DEFAULT_SETTINGS, migrateItem } from '../model';
import type { Item, Settings } from '../store';

const TODAY = '2026-12-01';
const item = (name: string, printedDate: string, over: Partial<Item> = {}) =>
  migrateItem({ id: name, name, place: 'fridge', printedDate, count: 1, status: 'active', addedOn: TODAY, ...over }, TODAY);
const settings = (over: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, onboarded: true, ...over });
/** Local time on a given day, like the phone's clock. */
const at = (iso: string, h: number, m = 0) => {
  const [y, mo, d] = iso.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m);
};

describe('time labels', () => {
  test('12-hour clock with minutes', () => {
    assert.equal(timeLabel(0), '12:00 AM');
    assert.equal(timeLabel(7, 45), '7:45 AM');
    assert.equal(timeLabel(12), '12:00 PM');
    assert.equal(timeLabel(18, 5), '6:05 PM');
    assert.equal(timeLabel(23, 59), '11:59 PM');
  });
});

describe('typing a custom time', () => {
  test('turns hour, minutes and AM/PM into a 24-hour time', () => {
    assert.deepEqual(parseTime('7', '45', false), { ok: true, hour: 7, minute: 45 });
    assert.deepEqual(parseTime('7', '05', true), { ok: true, hour: 19, minute: 5 });
    assert.deepEqual(parseTime('12', '00', false), { ok: true, hour: 0, minute: 0 }); // midnight
    assert.deepEqual(parseTime('12', '30', true), { ok: true, hour: 12, minute: 30 }); // half past noon
    assert.deepEqual(parseTime(' 9 ', '0', false), { ok: true, hour: 9, minute: 0 });
  });

  test('rejects impossible hours', () => {
    for (const h of ['0', '13', '', 'ab', '-1', '1.5', '100']) {
      const r = parseTime(h, '00', false);
      assert.equal(r.ok, false, h);
      assert.equal(!r.ok && r.field, 'hour', h);
    }
  });

  test('rejects impossible minutes', () => {
    for (const m of ['60', '75', '', 'x', '-5', '123']) {
      const r = parseTime('7', m, false);
      assert.equal(r.ok, false, m);
      assert.equal(!r.ok && r.field, 'minute', m);
    }
  });
});

describe('what the reminder says', () => {
  const items = [item('Milk', TODAY), item('Ham', '2026-11-29'), item('Bread', '2026-12-02'), item('Eggs', TODAY, { status: 'used' })];

  test('lists today and tomorrow, ignoring used food', () => {
    const msg = digestFor(TODAY, items, true, false);
    assert.deepEqual(msg, { title: '1 thing to use today', body: 'Use today: milk. Tomorrow: bread.' });
  });

  test('past-date food only when asked', () => {
    assert.equal(digestFor(TODAY, items, false, true)!.body, 'Past its date: ham. Use today: milk.');
  });

  test('no "tomorrow" part when that warning is off', () => {
    assert.equal(digestFor('2026-12-01', [item('Bread', '2026-12-02')], false, false), null);
  });

  test('titles when nothing is due today', () => {
    assert.equal(digestFor(TODAY, [item('Ham', '2026-11-29')], true, true)!.title, 'Some food is past its date');
    assert.equal(digestFor(TODAY, [item('Bread', '2026-12-02')], true, false)!.title, 'Heads-up for tomorrow');
  });

  test('names are joined naturally', () => {
    const three = [item('Milk', TODAY), item('Peas', TODAY), item('Jam', TODAY)];
    const msg = digestFor(TODAY, three, false, false)!;
    assert.equal(msg.title, '3 things to use today');
    assert.equal(msg.body, 'Use today: milk, peas and jam.');
  });

  test('nothing due means no reminder', () => {
    assert.equal(digestFor(TODAY, [item('Jam', '2026-12-20')], true, true), null);
  });
});

describe('when reminders are scheduled', () => {
  const items = [item('Milk', TODAY), item('Bread', '2026-12-03'), item('Ham', '2026-11-29')];

  test('off or before onboarding: nothing', () => {
    assert.deepEqual(planReminders(items, settings({ reminderHour: null }), at(TODAY, 9)), []);
    assert.deepEqual(planReminders(items, settings({ onboarded: false }), at(TODAY, 9)), []);
  });

  test('at the chosen hour and minute, only on days with something due', () => {
    const plan = planReminders(items, settings({ reminderHour: 7, reminderMinute: 45, warnDayBefore: false }), at(TODAY, 6));
    assert.deepEqual(plan.map(p => [p.at.getDate(), p.at.getHours(), p.at.getMinutes()]), [
      [1, 7, 45],
      [3, 7, 45],
    ]);
    assert.equal(plan[0].body, 'Past its date: ham. Use today: milk.');
    assert.equal(plan[1].body, 'Use today: bread.');
  });

  test('if today’s time has passed, it starts tomorrow and still mentions past-date food', () => {
    const plan = planReminders(items, settings({ reminderHour: 18, warnDayBefore: false }), at(TODAY, 19));
    assert.equal(plan[0].at.getDate(), 2);
    // Milk was due today but today's reminder time has gone, so it shows as past its date.
    assert.equal(plan[0].body, 'Past its date: milk and ham.');
  });

  test('exactly at the reminder time counts as passed', () => {
    const plan = planReminders([item('Milk', TODAY)], settings({ reminderHour: 18, warnDayBefore: false }), at(TODAY, 18));
    assert.equal(plan.length, 1);
    assert.equal(plan[0].at.getDate(), 2);
    assert.equal(plan[0].title, 'Some food is past its date');
  });

  test('past-date food is mentioned once, not every day', () => {
    const plan = planReminders([item('Ham', '2026-11-29'), item('Jam', '2026-12-10')], settings({ reminderHour: 9, warnDayBefore: false }), at(TODAY, 8));
    assert.deepEqual(plan.map(p => p.body), ['Past its date: ham.', 'Use today: jam.']);
  });

  test('never more than one a day, and never past the horizon', () => {
    const lots = Array.from({ length: 60 }, (_, i) => item(`Food ${i}`, `2026-12-${String((i % 31) + 1).padStart(2, '0')}`));
    const plan = planReminders(lots, settings({ reminderHour: 9 }), at(TODAY, 8));
    const days = plan.map(p => p.at.toDateString());
    assert.equal(new Set(days).size, days.length);
    assert.ok(plan.length <= REMINDER_HORIZON_DAYS);
    assert.ok(plan.length > 0 && plan.length < 64, 'iOS allows 64 pending notifications');
  });
});
