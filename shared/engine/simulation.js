// What-If Lab: deterministic decision simulation on top of the forecasting engine.

import { addDays, addMonths, diffDays, formatDate } from './dates.js';
import { round2, sum } from './money.js';
import { monthlyEquivalent, occurrencesBetween } from './recurrence.js';
import { forecast } from './forecast.js';

export const SCENARIO_TYPES = {
  purchase: { label: 'One-time purchase', direction: -1, recurring: false },
  vacation: { label: 'Vacation / trip', direction: -1, recurring: false },
  subscription: { label: 'New subscription', direction: -1, recurring: true },
  savings: { label: 'Save every month', direction: -1, recurring: true },
  emi: { label: 'New EMI / loan', direction: -1, recurring: true },
  expense_increase: { label: 'Increase in expenses', direction: -1, recurring: true },
  income_change: { label: 'Income change', direction: 1, recurring: true },
  cancel_recurring: { label: 'Cancel a recurring payment', direction: 1, recurring: true },
};

/** Last date a scenario applies (inclusive), or null for open-ended. */
export function scenarioEndDate(s) {
  const months = Number(s.duration) || 0;
  if (!months) return null;
  return addDays(addMonths(s.startDate, months), -1);
}

/** Converts a scenario into signed cash-flow adjustments between `from` and `to`. */
export function scenarioItems(s, from, to, recurring = []) {
  const meta = SCENARIO_TYPES[s.scenarioType];
  if (!meta) return [];
  const endDate = scenarioEndDate(s);
  const base = { title: s.name, kind: 'scenario', scenarioId: s.id, scenarioType: s.scenarioType, estimated: true, simulated: true };

  if (s.scenarioType === 'cancel_recurring') {
    const target = recurring.find((r) => r.id === s.targetId);
    if (!target) return [];
    const startFrom = s.startDate && s.startDate > from ? s.startDate : from;
    return occurrencesBetween(target.nextBillingDate, target.frequency, startFrom, to, { endDate: endDate || target.endDate || null }).map((date) => ({
      ...base,
      date,
      amount: Math.abs(Number(target.amount)),
      title: `Cancelled: ${target.name}`,
      category: target.category,
    }));
  }

  const freq = meta.recurring ? s.frequency || 'monthly' : 'none';
  const amount = Number(s.amount) || 0;
  const signed = s.scenarioType === 'income_change' ? amount : -Math.abs(amount);
  return occurrencesBetween(s.startDate, freq, from, to, { endDate }).map((date) => ({ ...base, date, amount: signed }));
}

export function scenarioMonthlyImpact(s, recurring = []) {
  if (s.scenarioType === 'cancel_recurring') {
    const t = recurring.find((r) => r.id === s.targetId);
    return t ? monthlyEquivalent(t.amount, t.frequency) : 0;
  }
  const meta = SCENARIO_TYPES[s.scenarioType];
  if (!meta?.recurring) return 0;
  const m = monthlyEquivalent(s.amount, s.frequency || 'monthly');
  return s.scenarioType === 'income_change' ? m : -m;
}

/**
 * Runs the baseline forecast and the forecast with the given scenarios applied.
 * @param {object} base forecast input (currentBalance, today, recurring, events, transactions …)
 * @param {Array} scenarios
 * @param {number} horizonDays
 */
export function simulate(base, scenarios = [], horizonDays = 90) {
  const today = base.today;
  const end = addDays(today, horizonDays);
  const baseline = forecast({ ...base, horizonDays });
  const adjustments = scenarios.flatMap((s) => scenarioItems(s, today, end, base.recurring || []));
  const simulated = forecast({ ...base, horizonDays, adjustments: [...(base.adjustments || []), ...adjustments] });

  const series = baseline.days.map((d, i) => ({
    date: d.date,
    label: d.label,
    baseline: d.balance,
    simulated: simulated.days[i].balance,
    difference: round2(simulated.days[i].balance - d.balance),
  }));

  // Upcoming obligations (from the baseline schedule) that would no longer be covered.
  const balanceOn = new Map(simulated.days.map((d) => [d.date, d.balance]));
  const baselineOn = new Map(baseline.days.map((d) => [d.date, d.balance]));
  const obligationsAtRisk = baseline.obligations
    .filter((o) => o.kind !== 'goal')
    .filter((o) => balanceOn.get(o.date) < 0 && baselineOn.get(o.date) >= 0)
    .map((o) => ({ ...o, simulatedBalance: balanceOn.get(o.date) }));

  const negativeDays = simulated.days.filter((d) => d.balance < 0).length;
  const monthlyImpact = round2(scenarios.reduce((acc, s) => acc + scenarioMonthlyImpact(s, base.recurring || []), 0));
  const oneTimeTotal = -sum(adjustments.filter((a) => !SCENARIO_TYPES[a.scenarioType]?.recurring), (a) => a.amount);
  const savingsAccumulated = -sum(adjustments.filter((a) => a.scenarioType === 'savings'), (a) => a.amount);

  const warnings = [];
  if (negativeDays > 0) {
    const first = simulated.days.find((d) => d.balance < 0);
    warnings.push({
      severity: 'critical',
      message: `With this decision your projected balance turns negative on ${formatDate(first.date)} and stays below zero for ${negativeDays} day${negativeDays === 1 ? '' : 's'} in the next ${horizonDays} days.`,
    });
  } else if (simulated.lowest.balance < simulated.lowBalanceThreshold) {
    warnings.push({
      severity: 'warning',
      message: `Your lowest projected balance falls to ₹${Math.round(simulated.lowest.balance).toLocaleString('en-IN')} on ${formatDate(simulated.lowest.date)}, below your ₹${simulated.lowBalanceThreshold.toLocaleString('en-IN')} comfort threshold.`,
    });
  }
  if (obligationsAtRisk.length) {
    warnings.push({
      severity: 'critical',
      message: `${obligationsAtRisk.length} upcoming obligation${obligationsAtRisk.length === 1 ? '' : 's'} (e.g. ${obligationsAtRisk[0].title} on ${formatDate(obligationsAtRisk[0].date)}) would not be fully covered.`,
    });
  }

  return {
    horizonDays,
    today,
    end,
    baseline,
    simulated,
    series,
    adjustments,
    comparison: {
      baselineEnd: baseline.endBalance,
      simulatedEnd: simulated.endBalance,
      endDifference: round2(simulated.endBalance - baseline.endBalance),
      baselineLowest: baseline.lowest,
      simulatedLowest: simulated.lowest,
      checkpoints: Object.fromEntries(
        Object.keys(baseline.checkpoints).map((k) => [k, { baseline: baseline.checkpoints[k], simulated: simulated.checkpoints[k], difference: round2(simulated.checkpoints[k] - baseline.checkpoints[k]) }]),
      ),
      monthlyImpact,
      oneTimeTotal: round2(oneTimeTotal),
      savingsAccumulated: round2(savingsAccumulated),
      negativeDays,
      obligationsAtRisk,
      daysToFirstNegative: negativeDays ? diffDays(today, simulated.days.find((d) => d.balance < 0).date) : null,
    },
    warnings,
    assumptions: [
      ...baseline.assumptions,
      'Simulated decisions are applied on their start date and repeat on their frequency for the chosen duration.',
      'Money moved to savings is shown as leaving your spendable balance; it is not lost.',
      'This is a simulation for exploration only, not financial advice.',
    ],
  };
}

/** Runs every scenario on its own and all of them combined, for side-by-side comparison. */
export function compareScenarios(base, scenarios, horizonDays = 90) {
  const individual = scenarios.map((s) => {
    const r = simulate(base, [s], horizonDays);
    return {
      id: s.id,
      name: s.name,
      scenarioType: s.scenarioType,
      endBalance: r.comparison.simulatedEnd,
      endDifference: r.comparison.endDifference,
      lowest: r.comparison.simulatedLowest,
      monthlyImpact: r.comparison.monthlyImpact,
      negativeDays: r.comparison.negativeDays,
      obligationsAtRisk: r.comparison.obligationsAtRisk.length,
      series: r.series.map((p) => p.simulated),
    };
  });
  const combined = scenarios.length ? simulate(base, scenarios, horizonDays) : null;
  return { individual, combined };
}
