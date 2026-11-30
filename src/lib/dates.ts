// Dates are stored as local calendar days ("YYYY-MM-DD"), never as timestamps,
// so "expires Thursday" stays Thursday whatever the time zone or hour.

export type ISODate = string;
export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

const DAY_KEYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MS_DAY = 86_400_000;

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(now: Date = new Date()): ISODate {
  return toISO(now);
}

export function addDays(iso: ISODate, days: number): ISODate {
  const d = fromISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: ISODate, to: ISODate): number {
  // Use UTC noon to stay clear of daylight-saving hour shifts.
  const a = fromISO(from);
  const b = fromISO(to);
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate(), 12);
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate(), 12);
  return Math.round((ub - ua) / MS_DAY);
}

export function dayKey(iso: ISODate): DayKey {
  return DAY_KEYS[fromISO(iso).getDay()];
}

export function dayShort(iso: ISODate): string {
  return dayKey(iso).toUpperCase();
}

export function weekdayName(iso: ISODate): string {
  return WEEKDAYS[fromISO(iso).getDay()];
}

/** "Thursday 3 Dec" */
export function formatLong(iso: ISODate): string {
  const d = fromISO(iso);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** "3 Dec" */
export function formatShort(iso: ISODate): string {
  const d = fromISO(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** "Today", "Tomorrow", "In 3 days", "Expired yesterday", "Expired 4 days ago" */
export function relativeLabel(iso: ISODate, today: ISODate): string {
  const n = daysBetween(today, iso);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n > 1) return `In ${n} days`;
  if (n === -1) return 'Expired yesterday';
  return `Expired ${-n} days ago`;
}

export function isValidISO(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  return toISO(fromISO(iso)) === iso;
}

/* ------------------------------------------------------------------ */
/* Printed-date parser                                                  */
/* Turns text read from packaging ("BEST BEFORE 03 DEC 26",            */
/* "EXP 12/04/2027", "BB 2026-12-03") into a calendar day.              */
/* ------------------------------------------------------------------ */

const MONTH_WORDS: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8,
  SEP: 9, SEPT: 9, OCT: 10, NOV: 11, DEC: 12,
};
const KEYWORDS = /(BEST\s*BEFORE|BEST\s*BY|USE\s*BY|BB[E]?|EXP(IRY|IRES)?|EXPIRATION|BBE|MHD)/;

type Candidate = { iso: ISODate; index: number };

function makeISO(y: number, m: number, d: number): ISODate | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const iso = `${y}-${pad(m)}-${pad(d)}`;
  return isValidISO(iso) ? iso : null;
}

function endOfMonth(y: number, m: number): ISODate | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12) return null;
  return toISO(new Date(y, m, 0));
}

export type DateOrder = 'DMY' | 'MDY';

export function parsePrintedDate(
  rawText: string,
  today: ISODate,
  order: DateOrder = 'DMY',
): ISODate | null {
  const text = rawText.toUpperCase().replace(/\s+/g, ' ');
  const found: Candidate[] = [];
  const push = (iso: ISODate | null, index: number) => {
    if (iso) found.push({ iso, index });
  };
  let m: RegExpExecArray | null;

  // 03 DEC 26 · 3 DEC 2026 · 03DEC26 · 03-DEC-2026
  const dMonY = /\b(\d{1,2})[\s.\-/]?([A-Z]{3,4})[\s.\-/]?(\d{4}|\d{2})\b/g;
  while ((m = dMonY.exec(text))) {
    const month = MONTH_WORDS[m[2]];
    if (month) push(makeISO(+m[3], month, +m[1]), m.index);
  }

  // DEC 03 2026 · DEC 3, 26
  const monDY = /\b([A-Z]{3,4})[\s.\-/]?(\d{1,2}),?[\s.\-/](\d{4}|\d{2})\b/g;
  while ((m = monDY.exec(text))) {
    const month = MONTH_WORDS[m[1]];
    if (month) push(makeISO(+m[3], month, +m[2]), m.index);
  }

  // DEC 2026 (month only: assume end of month)
  const monY = /\b([A-Z]{3,4})[\s.\-/](\d{4})\b/g;
  while ((m = monY.exec(text))) {
    const month = MONTH_WORDS[m[1]];
    if (month) push(endOfMonth(+m[2], month), m.index);
  }

  // 2026-12-03 · 2026.12.03 · 2026/12/03
  const ymd = /\b(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})\b/g;
  while ((m = ymd.exec(text))) push(makeISO(+m[1], +m[2], +m[3]), m.index);

  // 03/12/2026 · 03.12.26 · 12-03-26 (day/month order is ambiguous)
  const nums = /\b(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4}|\d{2})\b/g;
  while ((m = nums.exec(text))) {
    const a = +m[1];
    const b = +m[2];
    const y = +m[3];
    let iso: ISODate | null;
    if (a > 12) iso = makeISO(y, b, a); // must be day first
    else if (b > 12) iso = makeISO(y, a, b); // must be month first
    else iso = order === 'DMY' ? makeISO(y, b, a) : makeISO(y, a, b);
    push(iso, m.index);
  }

  // 12/2026 (month/year: end of month)
  // Skip when it is the tail of a longer date like 31/02/2027.
  const my = /\b(\d{1,2})[.\-/](\d{4})\b/g;
  while ((m = my.exec(text))) {
    const before = text.slice(Math.max(0, m.index - 2), m.index);
    if (/\d[.\-/]$/.test(before)) continue;
    push(endOfMonth(+m[2], +m[1]), m.index);
  }

  // Keep only dates that make sense for food: up to 60 days past, 5 years ahead.
  const plausible = found.filter(c => {
    const n = daysBetween(today, c.iso);
    return n >= -60 && n <= 365 * 5;
  });
  if (plausible.length === 0) return null;

  // Prefer the first date printed after a keyword like "BEST BEFORE".
  const kw = KEYWORDS.exec(text);
  if (kw) {
    const after = plausible
      .filter(c => c.index >= kw.index)
      .sort((x, y) => x.index - y.index);
    if (after.length) return after[0].iso;
  }
  plausible.sort((x, y) => x.index - y.index);
  return plausible[0].iso;
}
