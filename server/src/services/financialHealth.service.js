import { buildHealth } from '../../../shared/engine/dashboard.js';
import { computeHealth } from '../../../shared/engine/health.js';
import { inRange, totals, balanceAsOf } from '../../../shared/engine/analytics.js';
import { addMonths, endOfMonth, monthKey, startOfMonth } from '../../../shared/engine/dates.js';
import { monthlyEquivalent } from '../../../shared/engine/recurrence.js';
import { MonthlySnapshot, User } from '../models/index.js';
import { loadState } from './state.service.js';
import { today } from '../utils/today.js';

export async function getHealth(user) {
  const state = await loadState(user);
  const health = buildHealth(state, today());
  const snapshots = await MonthlySnapshot.find({ userId: user._id }).sort({ month: 1 }).limit(24);
  return { ...health, snapshots: snapshots.map((s) => s.toJSON()) };
}

/** Stores (or refreshes) the closing snapshot for the month that ended before `asOf`. */
export async function writeMonthlySnapshot(user, asOf = today()) {
  const state = await loadState(user);
  const monthStart = addMonths(startOfMonth(asOf), -1);
  const monthEnd = endOfMonth(monthStart);
  const t = totals(inRange(state.transactions, monthStart, monthEnd));
  const health = computeHealth({ ...state, transactions: state.transactions.filter((x) => x.date <= monthEnd), asOf: monthEnd });
  const recurringExpenses = state.recurring.filter((r) => r.status === 'active').reduce((a, r) => a + monthlyEquivalent(r.amount, r.frequency), 0);
  return MonthlySnapshot.findOneAndUpdate(
    { userId: user._id, month: monthKey(monthStart) },
    {
      $set: {
        income: t.income,
        expenses: t.expenses,
        savings: t.net,
        recurringExpenses: Math.round(recurringExpenses * 100) / 100,
        closingBalance: balanceAsOf(state.account.openingBalance, state.transactions, monthEnd),
        financialHealthScore: health.score,
      },
    },
    { upsert: true, returnDocument: 'after' },
  );
}

export async function snapshotAllUsers(asOf = today()) {
  let n = 0;
  for await (const user of User.find().cursor()) {
    try {
      await writeMonthlySnapshot(user, asOf);
      n++;
    } catch (err) {
      console.error('[snapshot] failed for user', String(user._id), err.message);
    }
  }
  return n;
}
