// Historical analytics over confirmed transactions.

import {
  addDays,
  addMonths,
  diffDays,
  eachDay,
  eachMonth,
  endOfMonth,
  formatDate,
  monthKey,
  monthLabel,
  startOfMonth,
} from './dates.js';
import { round2, sum } from './money.js';
import { isSavingsTransfer } from './goalPlan.js';

export const RANGE_PRESETS = {
  this_month: 'This month',
  last_month: 'Last month',
  last_3_months: 'Last 3 months',
  custom: 'Custom range',
};

/**
 * Resolves a date range preset to concrete dates plus the comparable previous period
 * (same number of days immediately before).
 */
export function resolveRange(preset, today, custom = {}) {
  let from;
  let to;
  switch (preset) {
    case 'last_month': {
      const lm = addMonths(startOfMonth(today), -1);
      from = lm;
      to = endOfMonth(lm);
      break;
    }
    case 'last_3_months':
      from = addMonths(startOfMonth(today), -2);
      to = today;
      break;
    case 'custom':
      from = custom.from || startOfMonth(today);
      to = custom.to || today;
      if (from > to) [from, to] = [to, from];
      break;
    case 'this_month':
    default:
      from = startOfMonth(today);
      to = today;
      preset = 'this_month';
  }
  const days = diffDays(from, to) + 1;
  let previous;
  if (preset === 'last_month' || (preset === 'this_month' && to === endOfMonth(to))) {
    const pm = addMonths(from, -1);
    previous = { from: pm, to: endOfMonth(pm) };
  } else if (preset === 'this_month') {
    // compare month-to-date against the same days of the previous month
    const pm = addMonths(from, -1);
    previous = { from: pm, to: [addDays(pm, days - 1), endOfMonth(pm)].sort()[0] };
  } else {
    previous = { from: addDays(from, -days), to: addDays(from, -1) };
  }
  return { preset, label: RANGE_PRESETS[preset], from, to, days, previous };
}

export function inRange(transactions, from, to) {
  return transactions.filter((t) => (!from || t.date >= from) && (!to || t.date <= to));
}

export const signedAmount = (t) => (t.type === 'income' ? Number(t.amount) : -Number(t.amount));

/** Balance at the end of `asOf` = opening balance + every confirmed transaction up to and including that day. */
export function balanceAsOf(openingBalance, transactions, asOf) {
  return round2(Number(openingBalance || 0) + sum(transactions.filter((t) => t.date <= asOf), signedAmount));
}

/**
 * Income and spending totals. Transfers into savings goals are reported separately as `saved`:
 * they reduce the balance but are not spending, so they count towards the savings rate.
 */
export function totals(transactions) {
  const income = sum(transactions.filter((t) => t.type === 'income'), (t) => t.amount);
  const expenses = sum(transactions.filter((t) => t.type === 'expense' && !isSavingsTransfer(t)), (t) => t.amount);
  const saved = sum(transactions.filter(isSavingsTransfer), (t) => t.amount);
  const net = round2(income - expenses);
  return { income, expenses, saved, net, savingsRate: income > 0 ? net / income : null, count: transactions.length };
}

export function byCategory(transactions, type = 'expense') {
  const map = new Map();
  for (const t of transactions) {
    if (t.type !== type || isSavingsTransfer(t)) continue;
    const cur = map.get(t.category) || { category: t.category, amount: 0, count: 0 };
    cur.amount += Number(t.amount);
    cur.count += 1;
    map.set(t.category, cur);
  }
  const rows = [...map.values()].map((r) => ({ ...r, amount: round2(r.amount) }));
  const total = sum(rows, (r) => r.amount);
  return rows
    .map((r) => ({ ...r, share: total > 0 ? r.amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export function monthlySeries(transactions, from, to) {
  return eachMonth(from, to).map((key) => {
    const txs = transactions.filter((t) => monthKey(t.date) === key && t.date >= from && t.date <= to);
    const t = totals(txs);
    return { month: key, label: monthLabel(key), income: t.income, expenses: t.expenses, saved: t.saved, net: t.net, savingsRate: t.savingsRate };
  });
}

export function dailySeries(openingBalance, transactions, from, to) {
  let balance = balanceAsOf(openingBalance, transactions, addDays(from, -1));
  const byDay = new Map();
  for (const t of inRange(transactions, from, to)) {
    const cur = byDay.get(t.date) || { income: 0, expenses: 0 };
    if (t.type === 'income') cur.income += Number(t.amount);
    else cur.expenses += Number(t.amount);
    byDay.set(t.date, cur);
  }
  return eachDay(from, to).map((date) => {
    const d = byDay.get(date) || { income: 0, expenses: 0 };
    balance = round2(balance + d.income - d.expenses);
    return { date, label: formatDate(date), income: round2(d.income), expenses: round2(d.expenses), balance };
  });
}

export function categoryChanges(currentTxs, previousTxs) {
  const cur = new Map(byCategory(currentTxs).map((r) => [r.category, r.amount]));
  const prev = new Map(byCategory(previousTxs).map((r) => [r.category, r.amount]));
  const cats = new Set([...cur.keys(), ...prev.keys()]);
  return [...cats]
    .map((category) => {
      const current = cur.get(category) || 0;
      const previous = prev.get(category) || 0;
      const change = round2(current - previous);
      return { category, current, previous, change, changePct: previous > 0 ? change / previous : null };
    })
    .sort((a, b) => b.change - a.change);
}

/** Flags expenses that are unusually large for their category (> 2.5x the category median, min ₹2,000). */
export function unusualTransactions(transactions) {
  const groups = new Map();
  for (const t of transactions) {
    if (t.type !== 'expense' || isSavingsTransfer(t)) continue;
    if (!groups.has(t.category)) groups.set(t.category, []);
    groups.get(t.category).push(Number(t.amount));
  }
  const medians = new Map();
  for (const [cat, amounts] of groups) {
    const s = [...amounts].sort((a, b) => a - b);
    medians.set(cat, s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2);
  }
  return transactions.filter((t) => {
    if (t.type !== 'expense' || isSavingsTransfer(t) || (groups.get(t.category)?.length || 0) < 4) return false;
    const med = medians.get(t.category);
    return t.amount >= 2000 && t.amount > med * 2.5;
  });
}

/** Average monthly income / expenses over the last `n` complete calendar months that contain data. */
export function monthlyAverages(transactions, today, n = 3) {
  const lastComplete = endOfMonth(addMonths(startOfMonth(today), -1));
  const firstTx = transactions.reduce((m, t) => (!m || t.date < m ? t.date : m), null);
  let months = [];
  for (let i = 0; i < n; i++) {
    const start = addMonths(startOfMonth(lastComplete), -i);
    if (firstTx && endOfMonth(start) >= firstTx) months.push(start);
  }
  months = months.reverse();
  let basis = 'complete_months';
  let txSets = months.map((m) => inRange(transactions, m, endOfMonth(m)));
  if (months.length === 0) {
    // brand new user: fall back to month-to-date
    basis = 'month_to_date';
    txSets = [inRange(transactions, startOfMonth(today), today)];
    months = [startOfMonth(today)];
  }
  const perMonth = txSets.map((txs, i) => ({ month: monthKey(months[i]), ...totals(txs) }));
  const k = perMonth.length || 1;
  return {
    basis,
    months: perMonth,
    income: round2(perMonth.reduce((a, m) => a + m.income, 0) / k),
    expenses: round2(perMonth.reduce((a, m) => a + m.expenses, 0) / k),
  };
}
