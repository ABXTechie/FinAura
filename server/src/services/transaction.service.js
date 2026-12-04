import { Transaction, Account } from '../models/index.js';
import { findRecentDuplicate, DUPLICATE_WINDOW_MS } from '../../../shared/engine/duplicates.js';
import { makeCrudService } from './crud.service.js';
import { badRequest, conflict, notFound } from '../utils/http.js';
import { Goal } from '../models/index.js';
import mongoose from 'mongoose';

/** A goalId must belong to the user, and only 'Savings' transfers can be linked to a goal. */
async function checkGoalLink(user, data) {
  if (!data.goalId) return;
  if (data.category && data.category !== 'Savings') throw badRequest('Only Savings transfers can be linked to a goal', [{ path: 'goalId', message: 'Use the Savings category for goal contributions' }]);
  if (!mongoose.isValidObjectId(data.goalId) || !(await Goal.exists({ _id: data.goalId, userId: user._id }))) throw notFound('Goal');
}

const base = makeCrudService(Transaction, 'Transaction');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function listTransactions(user, q) {
  const filter = { userId: user._id };
  if (q.from || q.to) filter.date = { ...(q.from && { $gte: q.from }), ...(q.to && { $lte: q.to }) };
  if (q.type) filter.type = q.type;
  if (q.category) filter.category = q.category;
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    filter.$or = [{ merchant: rx }, { description: rx }, { notes: rx }, { category: rx }];
  }
  const dir = q.order === 'asc' ? 1 : -1;
  const sort = q.sort === 'amount' ? { amount: dir, date: -1 } : { date: dir, createdAt: dir };
  const [items, total] = await Promise.all([
    Transaction.find(filter).sort(sort).skip((q.page - 1) * q.limit).limit(q.limit),
    Transaction.countDocuments(filter),
  ]);
  return { items, total, page: q.page, limit: q.limit, pages: Math.max(1, Math.ceil(total / q.limit)) };
}

/**
 * Creates a transaction with two layers of duplicate protection:
 * 1. Idempotency: a repeated clientRequestId returns the original record (no second insert).
 * 2. Fingerprint: an identical transaction created moments ago is rejected with 409.
 */
export async function createTransaction(user, data) {
  await checkGoalLink(user, data);
  if (data.clientRequestId) {
    const existing = await Transaction.findOne({ userId: user._id, clientRequestId: data.clientRequestId });
    if (existing) return { doc: existing, replayed: true };
  }
  const recent = await Transaction.find({ userId: user._id, date: data.date, amount: data.amount, createdAt: { $gte: new Date(Date.now() - DUPLICATE_WINDOW_MS) } });
  const dup = findRecentDuplicate(data, recent.map((r) => r.toJSON()));
  if (dup) throw conflict('This looks like a duplicate of a transaction you just added.', { duplicateId: dup.id });

  const account = data.accountId ? await Account.findOne({ _id: data.accountId, userId: user._id }) : await Account.findOne({ userId: user._id, isPrimary: true });
  try {
    const doc = await Transaction.create({ ...data, accountId: account?._id, userId: user._id });
    return { doc, replayed: false };
  } catch (err) {
    if (err?.code === 11000 && data.clientRequestId) {
      const existing = await Transaction.findOne({ userId: user._id, clientRequestId: data.clientRequestId });
      if (existing) return { doc: existing, replayed: true };
    }
    throw err;
  }
}

export const updateTransaction = async (user, id, data) => {
  const { accountId, ...rest } = data;
  await checkGoalLink(user, rest);
  if (rest.goalId === null) {
    const doc = await base.update(user, id, Object.fromEntries(Object.entries(rest).filter(([k]) => k !== 'goalId')));
    doc.goalId = undefined;
    return doc.save();
  }
  return base.update(user, id, rest);
};
export const deleteTransaction = base.remove;
