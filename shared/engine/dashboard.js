// Composes the analytics, recurring and forecasting modules into the views the app renders.
// The demo (client-side) and authenticated (server-side) experiences both call these
// exact functions, so every figure is produced by the same engine.

import { addDays, formatDate, addMonths, startOfMonth } from './dates.js';
import {
  balanceAsOf,
  byCategory,
  categoryChanges,
  dailySeries,
  inRange,
  monthlySeries,
  resolveRange,
  totals,
  unusualTransactions,
} from './analytics.js';
import { formatINR, formatPct } from './money.js';
import { forecast } from './forecast.js';
import { summarizeRecurring } from './recurring.js';
import { computeHealth, healthHistory } from './health.js';
import { compareScenarios, simulate } from './simulation.js';
import { describeGoal, evaluateGoal, summarizeGoals } from './goals.js';

export function normalizeState(state) {
  const account = state.account || { openingBalance: 0 };
  return {
    profile: state.profile || {},
    account,
    transactions: [...(state.transactions || [])].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    recurring: state.recurring || [],
    events: state.events || [],
    scenarios: state.scenarios || [],
    goals: state.goals || [],
    settings: state.settings || {},
  };
}

export function currentBalance(state, today) {
  return balanceAsOf(state.account.openingBalance, state.transactions, today);
}

export function forecastInput(state, today, opts = {}) {
  return {
    currentBalance: currentBalance(state, today),
    today,
    recurring: state.recurring,
    events: state.events,
    goals: state.goals || [],
    transactions: state.transactions,
    lowBalanceThreshold: opts.lowBalanceThreshold ?? state.settings?.lowBalanceThreshold ?? 5000,
    includeDiscretionary: opts.includeDiscretionary ?? true,
  };
}

export function buildInsights(state, today, range, ctx) {
  const insights = [];
  const { periodTotals, categories, changes, recurringSummary, fc } = ctx;
  if (categories[0]) {
    insights.push({
      id: 'top-category',
      tone: 'neutral',
      title: `${categories[0].category} is your largest expense`,
      body: `${formatINR(categories[0].amount)} (${formatPct(categories[0].share)}) of your spending in ${range.label.toLowerCase()} went to ${categories[0].category.toLowerCase()}.`,
    });
  }
  const riser = changes.find((c) => c.change > 0 && c.previous > 0);
  if (riser && riser.changePct > 0.15) {
    insights.push({
      id: 'category-increase',
      tone: 'warning',
      title: `${riser.category} spending is up ${formatPct(riser.changePct)}`,
      body: `${formatINR(riser.current)} vs ${formatINR(riser.previous)} in the previous comparable period.`,
    });
  }
  if (periodTotals.savingsRate != null) {
    const sr = periodTotals.savingsRate;
    insights.push({
      id: 'savings-rate',
      tone: sr >= 0.2 ? 'positive' : sr >= 0 ? 'neutral' : 'negative',
      title: sr >= 0 ? `You saved ${formatPct(sr)} of your income` : 'You spent more than you earned',
      body: `Income ${formatINR(periodTotals.income)} · expenses ${formatINR(periodTotals.expenses)} in ${range.label.toLowerCase()}.`,
    });
  }
  if (recurringSummary.monthlyTotal > 0) {
    insights.push({
      id: 'recurring',
      tone: 'neutral',
      title: `Recurring payments cost ${formatINR(recurringSummary.yearlyTotal)} a year`,
      body: `${recurringSummary.activeCount} active payments average ${formatINR(recurringSummary.monthlyTotal)} per month.`,
    });
  }
  for (const d of recurringSummary.duplicates.slice(0, 1)) {
    insights.push({ id: 'duplicate-sub', tone: 'warning', title: 'Possible overlapping subscriptions', body: `${d.reason} (${formatINR(d.monthlyCost)}/month combined).` });
  }
  for (const p of recurringSummary.priceChanges.filter((x) => x.change > 0).slice(0, 1)) {
    insights.push({ id: `price-${p.id}`, tone: 'warning', title: `${p.name} price went up`, body: `${formatINR(p.previous)} → ${formatINR(p.current)}, adding ${formatINR(p.yearlyImpact)} a year.` });
  }
  const goalNeedingAttention = (ctx.goals || []).find((g) => ['off_track', 'overdue', 'at_risk'].includes(g.track));
  const goalOnTrack = (ctx.goals || []).find((g) => g.track === 'on_track');
  if (goalNeedingAttention) insights.push({ id: `goal-${goalNeedingAttention.id}`, tone: 'warning', title: `${goalNeedingAttention.name} needs attention`, body: describeGoal(goalNeedingAttention) });
  else if (goalOnTrack) insights.push({ id: `goal-${goalOnTrack.id}`, tone: 'positive', title: `${goalOnTrack.name} is on track`, body: describeGoal(goalOnTrack) });
  if (fc.warnings[0]) {
    insights.push({ id: 'low-balance', tone: 'negative', title: 'Low balance ahead', body: fc.warnings[0].message });
  } else {
    insights.push({ id: 'forecast-ok', tone: 'positive', title: 'Upcoming bills are covered', body: `Your projected balance stays above ${formatINR(fc.lowBalanceThreshold)} for the next 30 days (lowest ${formatINR(fc.lowest.balance)} on ${formatDate(fc.lowest.date)}).` });
  }
  const unusual = unusualTransactions(inRange(state.transactions, range.from, range.to))[0];
  if (unusual) {
    insights.push({ id: `unusual-${unusual.id}`, tone: 'neutral', title: 'Unusually large expense', body: `${unusual.merchant} for ${formatINR(unusual.amount)} on ${formatDate(unusual.date)} is well above your typical ${unusual.category.toLowerCase()} spend.` });
  }
  return insights;
}

function trimLeadingEmpty(series) {
  const i = series.findIndex((m) => m.income > 0 || m.expenses > 0);
  return i === -1 ? series.slice(-1) : series.slice(i);
}

export function buildOverview(rawState, today, { preset = 'last_3_months', custom } = {}) {
  const state = normalizeState(rawState);
  const range = resolveRange(preset, today, custom);
  const txs = inRange(state.transactions, range.from, range.to);
  const prevTxs = inRange(state.transactions, range.previous.from, range.previous.to);
  const periodTotals = totals(txs);
  const previousTotals = totals(prevTxs);
  const categories = byCategory(txs);
  const changes = categoryChanges(txs, prevTxs);
  const recurringSummary = summarizeRecurring(state.recurring, state.transactions, today);
  const fc = forecast({ ...forecastInput(state, today), horizonDays: 30 });
  const balance = currentBalance(state, today);
  const goalsPreview = state.goals.filter((g) => (g.status || 'active') === 'active').map((g) => { const { contributions, ...rest } = evaluateGoal(g, state.transactions, today); return rest; });
  const chartFrom = addMonths(startOfMonth(today), -5) < range.from ? addMonths(startOfMonth(today), -5) : range.from;

  return {
    today,
    range,
    balance: {
      current: balance,
      projected30: fc.checkpoints[30],
      available: fc.availableToSpend,
      nextIncome: fc.nextIncome,
    },
    period: periodTotals,
    previous: previousTotals,
    recurringMonthly: recurringSummary.monthlyTotal,
    recurringYearly: recurringSummary.yearlyTotal,
    monthly: trimLeadingEmpty(monthlySeries(state.transactions, chartFrom, today < range.to ? range.to : today)),
    daily: dailySeries(state.account.openingBalance, state.transactions, range.from, range.to),
    categories,
    categoryChanges: changes,
    upcoming: fc.scheduled.filter((s) => s.date <= addDays(today, 14)).slice(0, 8),
    recent: state.transactions.slice(0, 8),
    insights: buildInsights(state, today, range, { periodTotals, categories, changes, recurringSummary, fc, goals: goalsPreview }),
    goals: goalsPreview.slice(0, 3),
    forecastPreview: fc.days.map((d) => ({ date: d.date, label: d.label, balance: d.balance })),
  };
}

export function buildCashflow(rawState, today, { horizonDays = 30, includeDiscretionary = true, lowBalanceThreshold } = {}) {
  const state = normalizeState(rawState);
  return forecast({ ...forecastInput(state, today, { includeDiscretionary, lowBalanceThreshold }), horizonDays });
}

export function buildRecurring(rawState, today) {
  const state = normalizeState(rawState);
  return summarizeRecurring(state.recurring, state.transactions, today);
}

export function buildHealth(rawState, today) {
  const state = normalizeState(rawState);
  const s = { ...state, asOf: today };
  return { ...computeHealth(s), history: healthHistory(state, today) };
}

export function buildSimulation(rawState, today, scenarios, { horizonDays = 90, includeDiscretionary = true } = {}) {
  const state = normalizeState(rawState);
  const base = forecastInput(state, today, { includeDiscretionary });
  return { ...simulate(base, scenarios, horizonDays), comparisonTable: compareScenarios(base, scenarios, horizonDays).individual };
}

export function buildGoals(rawState, today) {
  const state = normalizeState(rawState);
  return summarizeGoals(state.goals, state.transactions, today, forecastInput(state, today));
}
