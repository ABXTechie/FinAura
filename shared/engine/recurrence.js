// Recurrence maths for recurring payments, financial events and scenarios.
// Occurrence k is always computed from the original anchor date, so monthly
// schedules anchored on the 31st never drift (31 Jan → 28 Feb → 31 Mar).

import { addDays, addMonths, diffDays, monthsBetween } from './dates.js';
import { round2 } from './money.js';

export const FREQUENCIES = ['weekly', 'monthly', 'quarterly', 'yearly'];
export const RECURRENCES = ['none', ...FREQUENCIES];

const MONTH_STEP = { monthly: 1, quarterly: 3, yearly: 12 };

export function isRecurring(freq) {
  return FREQUENCIES.includes(freq);
}

/** The k-th occurrence (k = 0 is the anchor itself). */
export function nthOccurrence(anchor, freq, k) {
  if (freq === 'weekly') return addDays(anchor, 7 * k);
  if (MONTH_STEP[freq]) return addMonths(anchor, MONTH_STEP[freq] * k);
  return k === 0 ? anchor : null;
}

function firstIndexNear(anchor, freq, from) {
  if (from <= anchor) return 0;
  if (freq === 'weekly') return Math.max(0, Math.floor(diffDays(anchor, from) / 7) - 1);
  if (MONTH_STEP[freq]) return Math.max(0, Math.floor(monthsBetween(anchor, from) / MONTH_STEP[freq]) - 1);
  return 0;
}

/**
 * All occurrence dates of a schedule within [from, to] (inclusive).
 * @param {string} anchor first occurrence date
 * @param {string} freq 'none' | 'once' | weekly | monthly | quarterly | yearly
 * @param {object} opts { endDate?: last allowed date (inclusive), maxCount?: number of occurrences from anchor }
 */
export function occurrencesBetween(anchor, freq, from, to, { endDate = null, maxCount = null } = {}) {
  if (!anchor) return [];
  if (!isRecurring(freq)) {
    return anchor >= from && anchor <= to && (!endDate || anchor <= endDate) ? [anchor] : [];
  }
  const out = [];
  let k = firstIndexNear(anchor, freq, from);
  for (let guard = 0; guard < 5000; guard++, k++) {
    if (maxCount != null && k >= maxCount) break;
    const d = nthOccurrence(anchor, freq, k);
    if (d > to || (endDate && d > endDate)) break;
    if (d >= from) out.push(d);
  }
  return out;
}

/** First occurrence on or after `date`. Returns null when the schedule has ended. */
export function nextOccurrenceOnOrAfter(anchor, freq, date, opts = {}) {
  if (!isRecurring(freq)) return anchor >= date ? anchor : null;
  const horizon = freq === 'weekly' ? addDays(date, 7) : addMonths(date, (MONTH_STEP[freq] || 1) + 1);
  return occurrencesBetween(anchor, freq, date, horizon, opts)[0] ?? null;
}

export function monthlyEquivalent(amount, freq) {
  const a = Number(amount) || 0;
  switch (freq) {
    case 'weekly':
      return round2((a * 52) / 12);
    case 'monthly':
      return round2(a);
    case 'quarterly':
      return round2(a / 3);
    case 'yearly':
      return round2(a / 12);
    default:
      return 0;
  }
}

export function yearlyEquivalent(amount, freq) {
  const a = Number(amount) || 0;
  switch (freq) {
    case 'weekly':
      return round2(a * 52);
    case 'monthly':
      return round2(a * 12);
    case 'quarterly':
      return round2(a * 4);
    case 'yearly':
      return round2(a);
    default:
      return 0;
  }
}

export const FREQUENCY_LABEL = {
  none: 'One-time',
  once: 'One-time',
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};
