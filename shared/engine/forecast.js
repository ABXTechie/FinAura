// Deterministic cash-flow forecasting engine.
//
// projected balance(day) = balance at end of today
//                        + Σ scheduled income up to day
//                        − Σ scheduled expenses (recurring payments, bills, EMIs, events) up to day
//                        − estimated everyday spending (optional, from history) up to day
//
// Every number is computed from user data; nothing is guessed by a model.

import { addDays, diffDays, eachDay, formatDate } from './dates.js';
import { inRange } from './analytics.js';
import { round2, sum } from './money.js';
import { occurrencesBetween } from './recurrence.js';
import { isActive, matchesPayee } from './recurring.js';
import { goalPlanItems } from './goalPlan.js';

export const DEFAULT_LOW_BALANCE = 5000;
const NON_DISCRETIONARY = new Set(['Rent', 'Subscriptions', 'EMI', 'Utilities', 'Savings']);

/** Expands recurring payments and financial events into dated, signed cash-flow items within [from, to]. */
export function expandScheduled({ recurring = [], events = [], goals = [], transactions = [], from, to }) {
  const items = [];
  for (const r of recurring) {
    if (!isActive(r)) continue;
    for (const date of occurrencesBetween(r.nextBillingDate, r.frequency, from, to, { endDate: r.endDate || null })) {
      items.push({
        date,
        amount: -Math.abs(Number(r.amount)),
        title: r.name,
        kind: 'recurring',
        category: r.category,
        sourceId: r.id,
        frequency: r.frequency,
        estimated: true,
      });
    }
  }
  for (const e of events) {
    if (e.status && e.status !== 'scheduled') continue;
    const sign = e.eventType === 'income' ? 1 : -1;
    for (const date of occurrencesBetween(e.date, e.recurrence || 'none', from, to, { endDate: e.endDate || null })) {
      items.push({
        date,
        amount: sign * Math.abs(Number(e.amount)),
        title: e.title,
        kind: e.eventType,
        category: e.category || (e.eventType === 'income' ? 'Income' : e.eventType === 'emi' ? 'EMI' : 'Bills'),
        sourceId: e.id,
        frequency: e.recurrence || 'none',
        estimated: true,
      });
    }
  }
  for (const g of goals) items.push(...goalPlanItems(g, transactions, from, to));
  return items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount));
}

/**
 * Average daily everyday spending over the lookback window, excluding income and anything
 * already modelled as a recurring payment / scheduled event (rent, subscriptions, EMIs …).
 */
export function estimateDailyDiscretionary({ transactions = [], recurring = [], events = [], today, lookbackDays = 90 }) {
  const from = addDays(today, -lookbackDays);
  const to = addDays(today, -1);
  const relevant = inRange(transactions, from, to);
  if (relevant.length === 0) return { daily: 0, lookbackDays: 0, total: 0 };
  const firstDate = relevant.reduce((m, t) => (t.date < m ? t.date : m), to);
  const days = Math.max(1, diffDays(firstDate, to) + 1);
  const scheduledNames = [...recurring.map((r) => r.name), ...events.map((e) => e.title)];
  const discretionary = relevant.filter(
    (t) =>
      t.type === 'expense' &&
      !NON_DISCRETIONARY.has(t.category) &&
      !scheduledNames.some((n) => matchesPayee(n, t.merchant || t.description || '')),
  );
  const total = sum(discretionary, (t) => t.amount);
  return { daily: round2(total / days), lookbackDays: days, total };
}

/**
 * @param {object} input
 * @param {number} input.currentBalance balance at the end of `today` (confirmed transactions only)
 * @param {string} input.today
 * @param {number} input.horizonDays
 * @param {Array}  input.recurring
 * @param {Array}  input.events
 * @param {Array}  input.transactions history, used for the everyday-spending estimate
 * @param {boolean} input.includeDiscretionary
 * @param {number} input.discretionaryDaily optional override
 * @param {Array}  input.adjustments extra signed items (used by the What-If simulator)
 */
export function forecast({
  currentBalance,
  today,
  horizonDays = 30,
  recurring = [],
  events = [],
  goals = [],
  transactions = [],
  includeDiscretionary = true,
  discretionaryDaily = null,
  lowBalanceThreshold = DEFAULT_LOW_BALANCE,
  adjustments = [],
}) {
  const end = addDays(today, horizonDays);
  // Items dated today are treated as not yet paid/received.
  const scheduled = [...expandScheduled({ recurring, events, goals, transactions, from: today, to: end }), ...adjustments.filter((a) => a.date >= today && a.date <= end)].sort(
    (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount),
  );
  const est =
    discretionaryDaily != null
      ? { daily: Number(discretionaryDaily), lookbackDays: null, total: null }
      : estimateDailyDiscretionary({ transactions, recurring, events, today });
  const daily = includeDiscretionary ? est.daily : 0;

  const byDate = new Map();
  for (const it of scheduled) {
    if (!byDate.has(it.date)) byDate.set(it.date, []);
    byDate.get(it.date).push(it);
  }

  let balance = round2(Number(currentBalance) || 0);
  const days = [];
  let lowest = { date: today, balance };
  let inflowTotal = 0;
  let outflowTotal = 0;
  let discretionaryTotal = 0;
  for (const date of eachDay(today, end)) {
    const items = byDate.get(date) || [];
    const inflow = sum(items.filter((i) => i.amount > 0), (i) => i.amount);
    const outflow = -sum(items.filter((i) => i.amount < 0), (i) => i.amount);
    const disc = date === today ? 0 : daily; // today's everyday spend is already being recorded
    balance = round2(balance + inflow - outflow - disc);
    inflowTotal += inflow;
    outflowTotal += outflow;
    discretionaryTotal += disc;
    days.push({ date, label: formatDate(date), balance, inflow, outflow, discretionary: disc, items, offset: diffDays(today, date) });
    if (balance < lowest.balance) lowest = { date, balance };
  }

  const checkpoints = {};
  for (const n of [7, 15, 30, 60, 90]) {
    if (n <= horizonDays) checkpoints[n] = days[n].balance;
  }

  // contiguous periods below the threshold
  const lowPeriods = [];
  let open = null;
  for (const d of days) {
    if (d.balance < lowBalanceThreshold) {
      if (!open) open = { from: d.date, to: d.date, minBalance: d.balance, negative: d.balance < 0 };
      else {
        open.to = d.date;
        open.minBalance = Math.min(open.minBalance, d.balance);
        open.negative = open.negative || d.balance < 0;
      }
    } else if (open) {
      lowPeriods.push(open);
      open = null;
    }
  }
  if (open) lowPeriods.push(open);

  const warnings = lowPeriods.map((p) => ({
    type: p.negative ? 'negative' : 'low',
    from: p.from,
    to: p.to,
    minBalance: p.minBalance,
    message: p.negative
      ? `Projected balance goes negative between ${formatDate(p.from)} and ${formatDate(p.to)} (lowest ${Math.round(p.minBalance).toLocaleString('en-IN')}).`
      : `Projected balance drops below ₹${lowBalanceThreshold.toLocaleString('en-IN')} between ${formatDate(p.from)} and ${formatDate(p.to)}.`,
  }));

  const nextIncome = scheduled.find((i) => i.amount > 0) || null;
  const obligations = scheduled.filter((i) => i.amount < 0);
  const obligationsBeforeIncome = nextIncome ? obligations.filter((o) => o.date < nextIncome.date) : obligations;

  return {
    today,
    end,
    horizonDays,
    startBalance: round2(Number(currentBalance) || 0),
    endBalance: days[days.length - 1].balance,
    days,
    checkpoints,
    lowest,
    lowPeriods,
    warnings,
    scheduled,
    obligations,
    nextIncome,
    availableToSpend: round2((Number(currentBalance) || 0) - sum(obligationsBeforeIncome, (o) => -o.amount)),
    totals: {
      scheduledInflow: round2(inflowTotal),
      scheduledOutflow: round2(outflowTotal),
      discretionary: round2(discretionaryTotal),
    },
    discretionary: { included: includeDiscretionary, daily: est.daily, lookbackDays: est.lookbackDays },
    lowBalanceThreshold,
    assumptions: [
      'Starts from your current balance: opening balance plus every recorded transaction up to today.',
      'Recurring payments repeat on their billing schedule until paused or cancelled.',
      'Scheduled income, bills and EMIs are expected on their set dates and for their set amounts.',
      ...(goals.some((g) => g.plan?.amount > 0) ? ['Monthly savings-goal plans are treated as transfers out of this account until each goal is reached.'] : []),
      'Items scheduled for today are treated as not yet paid.',
      includeDiscretionary
        ? `Everyday spending is estimated at ₹${Math.round(est.daily).toLocaleString('en-IN')}/day, the average of your non-recurring expenses over the last ${est.lookbackDays ?? 90} days.`
        : 'Everyday (non-recurring) spending is not included.',
      'This is an estimate, not a guarantee. Real balances depend on what actually happens.',
    ],
  };
}
