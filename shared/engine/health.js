// Explainable financial wellness score (0–100). A transparent weighted model,
// not a credit score and not a professional financial assessment.

import { addMonths, endOfMonth, monthKey, startOfMonth, addDays } from './dates.js';
import { balanceAsOf, inRange, totals } from './analytics.js';
import { round2, sum } from './money.js';
import { monthlyEquivalent } from './recurrence.js';
import { expandScheduled } from './forecast.js';
import { isActive } from './recurring.js';
import { goalSaved } from './goalPlan.js';

export const HEALTH_WEIGHTS = {
  savingsRate: 0.25,
  emergencyFund: 0.25,
  recurringBurden: 0.2,
  consistency: 0.15,
  obligations: 0.15,
};

/** Piecewise-linear interpolation across [x, score] points (x ascending). */
export function scale(x, points) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x0, y0] = points[i - 1];
    if (x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return points[points.length - 1][1];
}

const CURVES = {
  savingsRate: [[0, 0], [0.1, 50], [0.2, 80], [0.3, 100]],
  emergencyFund: [[0, 0], [1, 35], [3, 70], [6, 100]],
  recurringBurden: [[0.3, 100], [0.4, 75], [0.55, 40], [0.7, 0]],
  consistency: [[0.1, 100], [0.25, 70], [0.5, 30], [0.75, 0]],
  obligations: [[0.5, 0], [1, 50], [2, 85], [3, 100]],
};

export function band(score) {
  if (score >= 80) return { label: 'Excellent', tone: 'positive' };
  if (score >= 65) return { label: 'Good', tone: 'positive' };
  if (score >= 50) return { label: 'Fair', tone: 'neutral' };
  return { label: 'Needs attention', tone: 'negative' };
}

function coefficientOfVariation(values) {
  if (values.length < 2) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return 0;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

/** Collects the raw measurable inputs for the score as of `asOf`. */
export function healthInputs({ account, transactions, recurring = [], events = [], goals = [], asOf, monthsBack = 3 }) {
  const opening = account?.openingBalance || 0;
  const firstTx = transactions.reduce((m, t) => (!m || t.date < m ? t.date : m), null);
  const lastComplete = endOfMonth(addMonths(startOfMonth(asOf), -1));
  const months = [];
  for (let i = monthsBack - 1; i >= 0; i--) {
    const s = addMonths(startOfMonth(lastComplete), -i);
    if (firstTx && endOfMonth(s) >= firstTx) months.push(s);
  }
  let basis = 'complete_months';
  let perMonth = months.map((m) => ({ month: monthKey(m), ...totals(inRange(transactions, m, endOfMonth(m))) }));
  if (perMonth.length === 0) {
    basis = 'month_to_date';
    perMonth = [{ month: monthKey(asOf), ...totals(inRange(transactions, startOfMonth(asOf), asOf)) }];
  }
  const avgIncome = round2(perMonth.reduce((a, m) => a + m.income, 0) / perMonth.length);
  const avgExpenses = round2(perMonth.reduce((a, m) => a + m.expenses, 0) / perMonth.length);
  const balance = balanceAsOf(opening, transactions, asOf);
  const recurringMonthly = sum(recurring.filter(isActive), (r) => monthlyEquivalent(r.amount, r.frequency));
  const emiMonthly = sum(
    events.filter((e) => e.eventType === 'emi' && (!e.status || e.status === 'scheduled')),
    (e) => monthlyEquivalent(e.amount, e.recurrence),
  );
  // Savings-goal transfers are not obligations, so they are left out here.
  const upcoming = expandScheduled({ recurring, events, from: addDays(asOf, 1), to: addDays(asOf, 30) });
  // Money already set aside in emergency-fund goals counts towards emergency coverage.
  const emergencySaved = round2(goals.filter((g) => g.goalType === 'emergency_fund' && g.status !== 'archived').reduce((a, g) => a + goalSaved(g, transactions.filter((t) => t.date <= asOf)), 0));
  const cushion = Math.max(0, balance) + emergencySaved;
  const obligations30 = -sum(upcoming.filter((u) => u.amount < 0), (u) => u.amount);
  return {
    basis,
    months: perMonth,
    avgIncome,
    avgExpenses,
    balance,
    recurringMonthly: round2(recurringMonthly + emiMonthly),
    obligations30,
    savingsRate: avgIncome > 0 ? (avgIncome - avgExpenses) / avgIncome : null,
    recurringShare: avgIncome > 0 ? (recurringMonthly + emiMonthly) / avgIncome : null,
    emergencySaved,
    emergencyMonths: avgExpenses > 0 ? cushion / avgExpenses : cushion > 0 ? Infinity : 0,
    expenseVariation: coefficientOfVariation(perMonth.map((m) => m.expenses)),
    obligationCoverage: obligations30 > 0 ? Math.max(0, balance) / obligations30 : Infinity,
  };
}

const fmtPct = (x) => `${Math.round(x * 100)}%`;
const fmtMonths = (x) => (Number.isFinite(x) ? `${x.toFixed(1)} months` : 'No expenses yet');
const fmtX = (x) => (Number.isFinite(x) ? `${x.toFixed(1)}×` : 'No obligations');

export function computeHealth(state) {
  const i = healthInputs(state);
  const metrics = [];
  const push = (key, label, value, display, score, explanation, target) => {
    const s = Math.round(Math.max(0, Math.min(100, score)));
    metrics.push({ key, label, value, display, score: s, weight: HEALTH_WEIGHTS[key], contribution: round2(s * HEALTH_WEIGHTS[key]), maxContribution: HEALTH_WEIGHTS[key] * 100, explanation, target });
  };

  push(
    'savingsRate',
    'Savings rate',
    i.savingsRate,
    i.savingsRate == null ? 'No income recorded' : fmtPct(i.savingsRate),
    i.savingsRate == null ? 0 : scale(i.savingsRate, CURVES.savingsRate),
    i.savingsRate == null
      ? 'No income recorded in the measured period, so nothing is being saved.'
      : `You kept ${fmtPct(Math.max(0, i.savingsRate))} of your average monthly income of ₹${Math.round(i.avgIncome).toLocaleString('en-IN')}.`,
    'Aim for 20% or more',
  );
  push(
    'emergencyFund',
    'Emergency fund coverage',
    i.emergencyMonths,
    fmtMonths(i.emergencyMonths),
    scale(Number.isFinite(i.emergencyMonths) ? i.emergencyMonths : 6, CURVES.emergencyFund),
    `Your balance${i.emergencySaved > 0 ? ` plus ₹${Math.round(i.emergencySaved).toLocaleString('en-IN')} in your emergency fund` : ''} would cover ${fmtMonths(i.emergencyMonths)} of average spending (₹${Math.round(i.avgExpenses).toLocaleString('en-IN')}/month).`,
    '3–6 months of expenses',
  );
  push(
    'recurringBurden',
    'Recurring payment burden',
    i.recurringShare,
    i.recurringShare == null ? (i.recurringMonthly > 0 ? 'No income' : '0%') : fmtPct(i.recurringShare),
    i.recurringShare == null ? (i.recurringMonthly > 0 ? 0 : 100) : scale(i.recurringShare, CURVES.recurringBurden),
    `Recurring payments and EMIs take ₹${Math.round(i.recurringMonthly).toLocaleString('en-IN')} a month${i.recurringShare != null ? `, ${fmtPct(i.recurringShare)} of income` : ''}.`,
    'Keep under 40% of income',
  );
  push(
    'consistency',
    'Spending consistency',
    i.expenseVariation,
    i.expenseVariation == null ? 'Not enough history' : `±${fmtPct(i.expenseVariation)} month to month`,
    i.expenseVariation == null ? 70 : scale(i.expenseVariation, CURVES.consistency),
    i.expenseVariation == null
      ? 'At least two months of history are needed; a neutral score is used until then.'
      : `Monthly spending varied by about ${fmtPct(i.expenseVariation)} around its average.`,
    'Variation under 15%',
  );
  push(
    'obligations',
    'Upcoming obligation coverage',
    i.obligationCoverage,
    fmtX(i.obligationCoverage),
    Number.isFinite(i.obligationCoverage) ? scale(i.obligationCoverage, CURVES.obligations) : 100,
    i.obligations30 > 0
      ? `Your balance covers the ₹${Math.round(i.obligations30).toLocaleString('en-IN')} of bills, EMIs and subscriptions due in the next 30 days ${fmtX(i.obligationCoverage)}.`
      : 'You have no scheduled obligations in the next 30 days.',
    'Cover 2× or more',
  );

  const score = Math.round(metrics.reduce((a, m) => a + m.score * m.weight, 0));
  return { score, band: band(score), metrics, inputs: i, suggestions: suggestions(metrics, i), asOf: state.asOf, disclaimer: 'Indicative financial wellness score based on your recorded data. Not a credit score or a professional financial assessment.' };
}

function suggestions(metrics, i) {
  const tips = {
    savingsRate: () =>
      i.avgIncome > 0
        ? `Saving an extra ₹${Math.max(500, Math.round(((0.2 - Math.max(0, i.savingsRate ?? 0)) * i.avgIncome) / 500) * 500).toLocaleString('en-IN')} a month would bring your savings rate to about 20%.`
        : 'Record your income so FinAura can measure how much you save.',
    emergencyFund: () => `Building your balance towards ₹${Math.round(i.avgExpenses * 3).toLocaleString('en-IN')} (3 months of expenses) would strengthen your safety net.`,
    recurringBurden: () => 'Review subscriptions and recurring payments; cancelling overlapping services lowers your fixed costs.',
    consistency: () => 'Set a monthly limit for your most variable categories to smooth out spending spikes.',
    obligations: () => 'Keep enough in your account to cover the next 30 days of bills and EMIs before discretionary purchases.',
  };
  return metrics
    .filter((m) => m.score < 75)
    .sort((a, b) => (100 - b.score) * b.weight - (100 - a.score) * a.weight)
    .map((m) => ({ metric: m.key, label: m.label, impact: round2((Math.min(100, 75) - m.score) * m.weight), text: tips[m.key]() }));
}

/** Score at the end of each past month that has data (for the trend chart). */
export function healthHistory(state, today, maxMonths = 6) {
  const firstTx = state.transactions.reduce((m, t) => (!m || t.date < m ? t.date : m), null);
  if (!firstTx) return [];
  const out = [];
  for (let k = maxMonths; k >= 1; k--) {
    const monthStart = addMonths(startOfMonth(today), -k);
    const asOf = endOfMonth(monthStart);
    if (asOf < firstTx || monthStart < startOfMonth(firstTx)) continue;
    const txs = state.transactions.filter((t) => t.date <= asOf);
    const h = computeHealth({ ...state, transactions: txs, asOf });
    out.push({ month: monthKey(asOf), score: h.score });
  }
  const current = computeHealth({ ...state, asOf: today });
  out.push({ month: monthKey(today), score: current.score, current: true });
  return out;
}
