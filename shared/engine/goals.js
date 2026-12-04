// Savings goals: progress, pace, projected completion and a cash-flow-aware affordability check.
//
// What makes FinAura's goals different from a progress bar: the monthly amount a goal needs is
// tested against the user's real projected cash flow (scheduled income, bills, EMIs, recurring
// payments, other goals and everyday spending). FinAura reports whether that amount fits, and the
// most the user could set aside each month without the projected balance dropping below their
// comfort threshold.

import { addDays, addMonths, diffDays, formatDate } from './dates.js';
import { round2, sum } from './money.js';
import { forecast } from './forecast.js';
import { goalContributions, goalSaved, isGoalActive, nextPlanDate } from './goalPlan.js';

export { goalContributions, goalSaved, goalPlanItems, isSavingsTransfer, SAVINGS_CATEGORY } from './goalPlan.js';

export const GOAL_TYPES = {
  emergency_fund: 'Emergency fund',
  travel: 'Travel',
  purchase: 'Big purchase',
  education: 'Education',
  home: 'Home',
  vehicle: 'Vehicle',
  wedding: 'Wedding / event',
  other: 'Other',
};

const DAYS_PER_MONTH = 30.4375;

/** Fractional months from a to b (b − a). */
export const monthsUntil = (a, b) => diffDays(a, b) / DAYS_PER_MONTH;

/**
 * Evaluates progress and pace for one goal.
 * pace = the goal's monthly plan if it has one, otherwise the average of the last 90 days of contributions.
 */
export function evaluateGoal(goal, transactions, today) {
  const contributions = goalContributions(goal, transactions);
  const target = Number(goal.targetAmount) || 0;
  const saved = goalSaved(goal, transactions);
  const remaining = round2(Math.max(0, target - saved));
  const progress = target > 0 ? Math.min(1, saved / target) : 0;
  const achieved = remaining <= 0 && target > 0;

  const recent = contributions.filter((c) => c.date > addDays(today, -90) && c.date <= today);
  const historicalPace = round2(sum(recent, (c) => c.amount) / 3);
  const planPace = Number(goal.plan?.amount) || 0;
  const pace = planPace > 0 ? planPace : historicalPace;
  const paceSource = planPace > 0 ? 'plan' : historicalPace > 0 ? 'history' : 'none';

  const hasDeadline = Boolean(goal.targetDate);
  const monthsLeft = hasDeadline ? Math.max(0, monthsUntil(today, goal.targetDate)) : null;
  // At least one monthly contribution is needed to finish, even if the deadline is this month.
  const requiredMonthly = hasDeadline && !achieved ? round2(remaining / Math.max(1, Math.ceil(monthsLeft))) : null;

  let projectedDate = null;
  if (achieved) projectedDate = contributions.length ? contributions[contributions.length - 1].date : today;
  else if (pace > 0) {
    const months = Math.ceil(remaining / pace);
    const start = paceSource === 'plan' ? nextPlanDate(today, Number(goal.plan.day) || 1) : today;
    projectedDate = paceSource === 'plan' ? addMonths(start, months - 1) : addMonths(today, months);
  }

  let track;
  if ((goal.status || 'active') === 'archived') track = 'archived';
  else if (achieved) track = 'achieved';
  else if (saved <= 0 && pace <= 0) track = 'not_started';
  else if (!hasDeadline) track = pace > 0 ? 'in_progress' : 'stalled';
  else if (goal.targetDate < today) track = 'overdue';
  else if (!projectedDate) track = 'off_track';
  else if (projectedDate <= goal.targetDate) track = 'on_track';
  else if (monthsUntil(goal.targetDate, projectedDate) <= 2) track = 'at_risk';
  else track = 'off_track';

  return {
    ...goal,
    saved,
    remaining,
    progress,
    achieved,
    contributions,
    contributionCount: contributions.length,
    lastContribution: contributions[contributions.length - 1] || null,
    pace,
    paceSource,
    historicalPace,
    monthsLeft: monthsLeft == null ? null : round2(monthsLeft),
    requiredMonthly,
    projectedDate,
    monthsLate: projectedDate && hasDeadline && projectedDate > goal.targetDate ? Math.ceil(monthsUntil(goal.targetDate, projectedDate)) : 0,
    track,
  };
}

/** Lowest projected balance if `monthly` is set aside for this goal from `startDate` for `months` months. */
function lowestWith(base, monthly, startDate, months, horizonDays) {
  const adjustments = [];
  if (monthly > 0) {
    for (let k = 0; k < months; k++) {
      const date = addMonths(startDate, k);
      if (diffDays(base.today, date) > horizonDays) break;
      adjustments.push({ date, amount: -monthly, title: 'Goal contribution', kind: 'goal', estimated: true, simulated: true });
    }
  }
  return forecast({ ...base, horizonDays, adjustments: [...(base.adjustments || []), ...adjustments] }).lowest;
}

/**
 * Cash-flow affordability for a goal.
 * `base` is a forecast input that already includes every *other* goal's plan.
 */
export function goalAffordability(goal, evaluated, base, today) {
  const threshold = base.lowBalanceThreshold ?? 5000;
  const startDate = nextPlanDate(addDays(today, 1), Number(goal.plan?.day) || 1);
  const months = evaluated.targetDate ? Math.max(1, Math.ceil(evaluated.monthsLeft || 0)) : 12;
  const horizonDays = Math.min(365, Math.max(60, diffDays(today, addMonths(startDate, months)) + 15));
  const needed = evaluated.requiredMonthly ?? evaluated.pace ?? 0;

  const baseline = lowestWith(base, 0, startDate, months, horizonDays);
  const withNeeded = needed > 0 ? lowestWith(base, needed, startDate, months, horizonDays) : baseline;

  // Largest monthly amount (to the nearest ₹100) that keeps the projection above the threshold.
  let maxAffordable = 0;
  if (baseline.balance >= threshold) {
    let lo = 0;
    let hi = Math.max(1000, Math.ceil((baseline.balance - threshold) / 100) * 100 + 100000);
    for (let i = 0; i < 22 && hi - lo > 100; i++) {
      const mid = Math.round((lo + hi) / 200) * 100;
      if (lowestWith(base, mid, startDate, months, horizonDays).balance >= threshold) lo = mid;
      else hi = mid;
    }
    maxAffordable = lo;
  }

  return {
    monthlyNeeded: needed,
    startDate,
    months,
    horizonDays,
    threshold,
    fits: needed <= 0 || withNeeded.balance >= threshold,
    goesNegative: withNeeded.balance < 0,
    lowestWithPlan: withNeeded,
    lowestWithoutPlan: baseline,
    maxAffordableMonthly: maxAffordable,
  };
}

const STATUS_RANK = { overdue: 0, off_track: 1, at_risk: 2, stalled: 3, not_started: 4, in_progress: 5, on_track: 6, achieved: 7, archived: 8 };

/**
 * Builds the goals view. `forecastBase` is the standard forecast input (balance, schedule, goals …).
 */
export function summarizeGoals(goals, transactions, today, forecastBase) {
  const evaluated = goals.map((g) => evaluateGoal(g, transactions, today));
  const enriched = evaluated.map((e) => {
    if (!isGoalActive(e) || e.achieved || !forecastBase) return { ...e, affordability: null };
    // Test this goal's requirement on top of every other goal's plan.
    const base = { ...forecastBase, goals: (forecastBase.goals || []).filter((g) => g.id !== e.id) };
    return { ...e, affordability: goalAffordability(e, e, base, today) };
  });
  const active = enriched.filter((g) => isGoalActive(g));
  const open = active.filter((g) => !g.achieved);
  return {
    goals: enriched.sort((a, b) => STATUS_RANK[a.track] - STATUS_RANK[b.track] || (a.targetDate || '9999').localeCompare(b.targetDate || '9999')),
    totals: {
      count: active.length,
      achieved: active.filter((g) => g.achieved).length,
      onTrack: open.filter((g) => g.track === 'on_track').length,
      needsAttention: open.filter((g) => ['off_track', 'at_risk', 'overdue', 'stalled'].includes(g.track)).length,
      saved: sum(active, (g) => g.saved),
      target: sum(active, (g) => g.targetAmount),
      monthlyPlanned: sum(open, (g) => Number(g.plan?.amount) || 0),
      monthlyRequired: sum(open, (g) => g.requiredMonthly || 0),
    },
  };
}

/** One-line, deterministic description used by insights and the assistant. */
export function describeGoal(g) {
  const fmt = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  switch (g.track) {
    case 'achieved':
      return `${g.name} is complete: ${fmt(g.saved)} saved.`;
    case 'on_track':
      return `${g.name} is on track: ${fmt(g.saved)} of ${fmt(g.targetAmount)} saved, expected by ${formatDate(g.projectedDate, { withYear: true })} (target ${formatDate(g.targetDate, { withYear: true })}).`;
    case 'at_risk':
    case 'off_track':
      return `${g.name} is ${g.track === 'at_risk' ? 'at risk' : 'off track'}: at ${fmt(g.pace)}/month it finishes ${g.projectedDate ? formatDate(g.projectedDate, { withYear: true }) : 'never'}, ${g.monthsLate ? `${g.monthsLate} month${g.monthsLate === 1 ? '' : 's'} late` : 'late'}. It needs ${fmt(g.requiredMonthly)}/month to finish by ${formatDate(g.targetDate, { withYear: true })}.`;
    case 'overdue':
      return `${g.name} passed its target date with ${fmt(g.remaining)} still to save.`;
    case 'not_started':
      return `${g.name} hasn't started: ${fmt(g.targetAmount)} to save${g.requiredMonthly ? `, about ${fmt(g.requiredMonthly)}/month to finish by ${formatDate(g.targetDate, { withYear: true })}` : ''}.`;
    default:
      return `${g.name}: ${fmt(g.saved)} of ${fmt(g.targetAmount)} saved.`;
  }
}
