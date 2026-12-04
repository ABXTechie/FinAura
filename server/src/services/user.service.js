import { Account, Transaction, RecurringPayment, FinancialEvent, Scenario, MonthlySnapshot, User } from '../models/index.js';
import { generateDemoData } from '../../../shared/seed/demo.js';
import { today } from '../utils/today.js';

export async function deleteFinancialData(user) {
  const userId = user._id;
  const results = await Promise.all([
    Transaction.deleteMany({ userId }),
    RecurringPayment.deleteMany({ userId }),
    FinancialEvent.deleteMany({ userId }),
    Scenario.deleteMany({ userId }),
    MonthlySnapshot.deleteMany({ userId }),
  ]);
  await Account.updateMany({ userId }, { $set: { openingBalance: 0 } });
  return { deleted: results.reduce((a, r) => a + r.deletedCount, 0) };
}

export async function deleteAccount(user) {
  await deleteFinancialData(user);
  await Account.deleteMany({ userId: user._id });
  await User.deleteOne({ _id: user._id });
}

/** Optional: copies the demo profile into the signed-in user's own (private) records as a starting point. */
export async function importSampleData(user) {
  await deleteFinancialData(user);
  const demo = generateDemoData(today());
  const userId = user._id;
  const account = await Account.findOneAndUpdate({ userId, isPrimary: true }, { $set: { openingBalance: demo.account.openingBalance, openingDate: demo.account.openingDate } }, { returnDocument: 'after' });
  const recIds = new Map();
  const strip = ({ id, createdAt, order, ...rest }) => rest;
  const recs = await RecurringPayment.insertMany(demo.recurring.map((r) => ({ ...strip(r), userId })));
  demo.recurring.forEach((r, i) => recIds.set(r.id, String(recs[i]._id)));
  await Transaction.insertMany(demo.transactions.map((t) => ({ ...strip(t), accountId: account._id, userId })));
  await FinancialEvent.insertMany(demo.events.map((e) => ({ ...strip(e), userId })));
  await Scenario.insertMany(demo.scenarios.map((s) => ({ ...strip(s), targetId: s.targetId ? recIds.get(s.targetId) : undefined, userId })));
  return { transactions: demo.transactions.length, recurring: demo.recurring.length, events: demo.events.length };
}
