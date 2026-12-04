// Low-level goal helpers shared by the forecast engine and the goals module.
// Kept free of forecast imports to avoid a circular dependency.

import { addMonths, daysInMonth, toDate, toISO } from './dates.js';
import { round2, sum } from './money.js';

export const SAVINGS_CATEGORY = 'Savings';

/** A transfer into savings (a goal contribution): reduces the balance but is not spending. */
export const isSavingsTransfer = (t) => t.type === 'expense' && t.category === SAVINGS_CATEGORY;

export const isGoalActive = (g) => (g.status || 'active') === 'active';

export function goalContributions(goal, transactions = []) {
  return transactions
    .filter((t) => t.goalId && String(t.goalId) === String(goal.id) && isSavingsTransfer(t))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Amount saved so far = amount already saved when the goal was created + recorded contributions. */
export function goalSaved(goal, transactions = []) {
  return round2(Number(goal.initialAmount || 0) + sum(goalContributions(goal, transactions), (t) => t.amount));
}

function dayInMonth(iso, day) {
  const d = toDate(iso);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  return toISO(new Date(Date.UTC(y, m, Math.min(day, daysInMonth(y, m)))));
}

/** First plan date on or after `from` for a monthly plan on `day`. */
export function nextPlanDate(from, day = 1) {
  const candidate = dayInMonth(from, day);
  return candidate >= from ? candidate : dayInMonth(addMonths(from.slice(0, 8) + '01', 1), day);
}

/**
 * Future monthly transfers implied by a goal's savings plan, between `from` and `to`.
 * The plan stops once the remaining amount would be fully covered.
 */
export function goalPlanItems(goal, transactions, from, to) {
  const amount = Number(goal.plan?.amount || 0);
  if (!isGoalActive(goal) || !(amount > 0)) return [];
  const remaining = round2(Number(goal.targetAmount) - goalSaved(goal, transactions));
  if (remaining <= 0) return [];
  const start = goal.plan.startDate && goal.plan.startDate > from ? goal.plan.startDate : from;
  const out = [];
  let left = remaining;
  let date = nextPlanDate(start, Number(goal.plan.day) || 1);
  for (let guard = 0; guard < 600 && date <= to && left > 0; guard++) {
    const amt = round2(Math.min(amount, left));
    out.push({
      date,
      amount: -amt,
      title: `Save for ${goal.name}`,
      kind: 'goal',
      category: SAVINGS_CATEGORY,
      sourceId: goal.id,
      goalId: goal.id,
      frequency: 'monthly',
      estimated: true,
    });
    left = round2(left - amt);
    date = dayInMonth(addMonths(date.slice(0, 8) + '01', 1), Number(goal.plan.day) || 1);
  }
  return out;
}
