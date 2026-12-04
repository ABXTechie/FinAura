import mongoose from 'mongoose';
import { Goal, Transaction } from '../models/index.js';
import { buildGoals } from '../../../shared/engine/dashboard.js';
import { SAVINGS_CATEGORY } from '../../../shared/engine/goalPlan.js';
import { makeCrudService } from './crud.service.js';
import { createTransaction } from './transaction.service.js';
import { loadState } from './state.service.js';
import { badRequest, notFound } from '../utils/http.js';
import { today } from '../utils/today.js';

const crud = makeCrudService(Goal, 'Goal', { sort: { createdAt: 1 } });

export const goalCrud = {
  ...crud,
  /** Deleting a goal keeps its contribution transfers (the money really moved) but unlinks them. */
  remove: async (user, id) => {
    const goal = await crud.remove(user, id);
    await Transaction.updateMany({ userId: user._id, goalId: goal._id }, { $unset: { goalId: 1 } });
    return goal;
  },
};

/** Ensures a goalId in a request belongs to the authenticated user. */
export async function assertOwnGoal(user, goalId) {
  if (!goalId) return null;
  if (!mongoose.isValidObjectId(goalId)) throw notFound('Goal');
  const goal = await Goal.findOne({ _id: goalId, userId: user._id });
  if (!goal) throw notFound('Goal');
  return goal;
}

/** Records money moved into a goal as a 'Savings' transfer linked to the goal. */
export async function addContribution(user, goalId, { amount, date, notes, clientRequestId }) {
  const goal = await assertOwnGoal(user, goalId);
  if (goal.status !== 'active') throw badRequest('This goal is archived. Reactivate it to add money.');
  return createTransaction(user, {
    type: 'expense',
    category: SAVINGS_CATEGORY,
    merchant: `Goal · ${goal.name}`.slice(0, 120),
    amount,
    date,
    notes: notes || '',
    goalId: goal._id,
    clientRequestId,
  });
}

export async function getGoalsSummary(user) {
  return buildGoals(await loadState(user), today());
}
