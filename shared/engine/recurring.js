// Subscription & recurring-payment intelligence.

import { addDays, diffDays } from './dates.js';
import { round2, sum } from './money.js';
import { monthlyEquivalent, nextOccurrenceOnOrAfter, occurrencesBetween, yearlyEquivalent } from './recurrence.js';

const STOPWORDS = new Set(['premium', 'plan', 'subscription', 'family', 'monthly', 'yearly', 'annual', 'membership', 'pro', 'plus', 'basic', 'standard', 'mobile', 'india', 'the', 'and', 'duo', 'individual', 'student', 'music']);

export function normalizeName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function keyTokens(name) {
  return normalizeName(name).filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

export function namesMatch(a, b) {
  const ta = keyTokens(a);
  const tb = keyTokens(b);
  if (!ta.length || !tb.length) return false;
  const ja = ta.join('');
  const jb = tb.join('');
  if (ja === jb) return true;
  return ta.some((t) => t.length >= 5 && jb.includes(t)) || tb.some((t) => t.length >= 5 && ja.includes(t));
}

/** Strict payee match used for payment history: every word of the payment name appears in the merchant. */
export function matchesPayee(paymentName, merchant) {
  const need = normalizeName(paymentName);
  if (!need.length) return false;
  const have = new Set(normalizeName(merchant));
  return need.every((t) => have.has(t));
}

export const isActive = (r) => (r.status || 'active') === 'active';

/** Next billing date on/after today, rolling a stale stored nextBillingDate forward. */
export function effectiveNextDate(r, today) {
  return nextOccurrenceOnOrAfter(r.nextBillingDate, r.frequency, today, { endDate: r.endDate || null });
}

export function detectDuplicates(recurring) {
  const active = recurring.filter(isActive);
  const groups = [];
  const seen = new Set();
  for (let i = 0; i < active.length; i++) {
    if (seen.has(active[i].id)) continue;
    const group = [active[i]];
    for (let j = i + 1; j < active.length; j++) {
      if (seen.has(active[j].id)) continue;
      if (namesMatch(active[i].name, active[j].name)) group.push(active[j]);
    }
    if (group.length > 1) {
      group.forEach((g) => seen.add(g.id));
      const monthly = sum(group, (g) => monthlyEquivalent(g.amount, g.frequency));
      groups.push({
        ids: group.map((g) => g.id),
        names: group.map((g) => g.name),
        monthlyCost: monthly,
        reason: `${group.map((g) => g.name).join(' and ')} look like overlapping services`,
      });
    }
  }
  return groups;
}

/**
 * Detects price changes by comparing the recorded payment history for a subscription
 * (expense transactions whose merchant matches its name) with its current amount.
 */
export function detectPriceChanges(recurring, transactions) {
  const out = [];
  for (const r of recurring.filter(isActive)) {
    const history = transactions
      .filter((t) => t.type === 'expense' && t.category === r.category && matchesPayee(r.name, t.merchant || t.description))
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    if (history.length === 0) continue;
    const amounts = history.map((h) => Number(h.amount));
    const first = amounts[0];
    const last = amounts[amounts.length - 1];
    const current = Number(r.amount);
    const previous = last !== current ? last : first !== current ? first : null;
    if (previous == null || previous === current) {
      // also catch a change inside the history itself
      if (first !== last) {
        out.push(priceChange(r, first, last, history));
      }
      continue;
    }
    out.push(priceChange(r, previous, current, history));
  }
  return out;
}

function priceChange(r, previous, current, history) {
  const change = round2(current - previous);
  const changedOn = [...history].reverse().find((h) => Number(h.amount) === current)?.date || null;
  return {
    id: r.id,
    name: r.name,
    previous,
    current,
    change,
    changePct: previous > 0 ? change / previous : null,
    changedOn,
    yearlyImpact: round2(yearlyEquivalent(Math.abs(change), r.frequency) * Math.sign(change)),
    payments: history.length,
  };
}

export function summarizeRecurring(recurring, transactions, today, { upcomingDays = 30 } = {}) {
  const active = recurring.filter(isActive);
  const enriched = recurring.map((r) => {
    const next = isActive(r) ? effectiveNextDate(r, today) : null;
    return {
      ...r,
      effectiveNextDate: next,
      daysUntil: next ? diffDays(today, next) : null,
      monthlyCost: monthlyEquivalent(r.amount, r.frequency),
      yearlyCost: yearlyEquivalent(r.amount, r.frequency),
    };
  });
  const monthlyTotal = sum(active, (r) => monthlyEquivalent(r.amount, r.frequency));
  const yearlyTotal = sum(active, (r) => yearlyEquivalent(r.amount, r.frequency));
  const horizon = addDays(today, upcomingDays);

  const timeline = [];
  for (const r of active) {
    for (const date of occurrencesBetween(r.nextBillingDate, r.frequency, today, horizon, { endDate: r.endDate || null })) {
      timeline.push({ id: r.id, name: r.name, amount: Number(r.amount), category: r.category, frequency: r.frequency, date, daysUntil: diffDays(today, date) });
    }
  }
  timeline.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount));

  const byCat = new Map();
  for (const r of active) byCat.set(r.category, round2((byCat.get(r.category) || 0) + monthlyEquivalent(r.amount, r.frequency)));

  const subs = active.filter((r) => r.category === 'Subscriptions');
  return {
    items: enriched,
    subscriptions: {
      count: subs.length,
      monthly: sum(subs, (r) => monthlyEquivalent(r.amount, r.frequency)),
      yearly: sum(subs, (r) => yearlyEquivalent(r.amount, r.frequency)),
    },
    activeCount: active.length,
    monthlyTotal,
    yearlyTotal,
    upcoming: timeline,
    upcomingTotal: sum(timeline, (t) => t.amount),
    byCategory: [...byCat.entries()].map(([category, monthly]) => ({ category, monthly })).sort((a, b) => b.monthly - a.monthly),
    largest: [...enriched].filter(isActive).sort((a, b) => b.monthlyCost - a.monthlyCost).slice(0, 5),
    duplicates: detectDuplicates(recurring),
    priceChanges: detectPriceChanges(recurring, transactions),
  };
}
