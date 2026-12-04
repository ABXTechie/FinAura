// Date helpers that operate on calendar dates as 'YYYY-MM-DD' strings.
// Working with plain calendar strings (in UTC internally) avoids timezone drift,
// which matters a lot for month-boundary financial calculations.

export const DAY_MS = 86_400_000;
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(v) {
  if (typeof v !== 'string' || !ISO_RE.test(v)) return false;
  const d = toDate(v);
  return !Number.isNaN(d.getTime()) && toISO(d) === v;
}

export function toDate(iso) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISO(date) {
  return date.toISOString().slice(0, 10);
}

/** Accepts Date | ISO string | timestamp and returns 'YYYY-MM-DD'. */
export function normalizeDate(value) {
  if (value == null) return null;
  if (value instanceof Date) return toISO(value);
  if (typeof value === 'number') return toISO(new Date(value));
  return String(value).slice(0, 10);
}

export function todayISO(timeZone = 'Asia/Kolkata', now = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return toISO(now);
  }
}

export function addDays(iso, n) {
  return toISO(new Date(toDate(iso).getTime() + n * DAY_MS));
}

export function daysInMonth(year, monthIndex0) {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

/** Adds calendar months, clamping the day to the end of the target month (Jan 31 + 1 → Feb 28/29). */
export function addMonths(iso, n) {
  const d = toDate(iso);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + n;
  const targetYear = y + Math.floor(m / 12);
  const targetMonth = ((m % 12) + 12) % 12;
  const day = Math.min(d.getUTCDate(), daysInMonth(targetYear, targetMonth));
  return toISO(new Date(Date.UTC(targetYear, targetMonth, day)));
}

/** Whole days from a to b (b - a). */
export function diffDays(a, b) {
  return Math.round((toDate(b) - toDate(a)) / DAY_MS);
}

export function monthsBetween(a, b) {
  const da = toDate(a);
  const db = toDate(b);
  return (db.getUTCFullYear() - da.getUTCFullYear()) * 12 + (db.getUTCMonth() - da.getUTCMonth());
}

export function startOfMonth(iso) {
  return iso.slice(0, 8) + '01';
}

export function endOfMonth(iso) {
  const d = toDate(iso);
  return toISO(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
}

export function monthKey(iso) {
  return iso.slice(0, 7);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthLabel(keyOrIso, withYear = false) {
  const [y, m] = keyOrIso.split('-');
  const label = MONTHS[Number(m) - 1];
  return withYear ? `${label} ${y}` : label;
}

export function formatDate(iso, opts = {}) {
  if (!iso) return '';
  const d = toDate(iso);
  const day = d.getUTCDate();
  const mon = MONTHS[d.getUTCMonth()];
  if (opts.withYear) return `${day} ${mon} ${d.getUTCFullYear()}`;
  return `${day} ${mon}`;
}

export function weekdayShort(iso) {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][toDate(iso).getUTCDay()];
}

export function isBetween(iso, from, to) {
  return (!from || iso >= from) && (!to || iso <= to);
}

export function maxDate(a, b) {
  return a > b ? a : b;
}

export function minDate(a, b) {
  return a < b ? a : b;
}

export function eachDay(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function eachMonth(from, to) {
  const out = [];
  for (let m = startOfMonth(from); m <= to; m = addMonths(m, 1)) out.push(monthKey(m));
  return out;
}
