// Loads a user's complete financial state in the shape the shared engine expects.
import { Account, Transaction, RecurringPayment, FinancialEvent, Scenario, Goal } from '../models/index.js';
import { ensurePrimaryAccount } from '../middleware/auth.js';

const plain = (docs) => docs.map((d) => d.toJSON());

export async function loadState(user) {
  const userId = user._id;
  const [account, transactions, recurring, events, scenarios, goals] = await Promise.all([
    Account.findOne({ userId, isPrimary: true }).then((a) => a || ensurePrimaryAccount(user)),
    Transaction.find({ userId }).sort({ date: -1, createdAt: -1 }),
    RecurringPayment.find({ userId }).sort({ createdAt: 1 }),
    FinancialEvent.find({ userId }).sort({ date: 1 }),
    Scenario.find({ userId }).sort({ createdAt: 1 }),
    Goal.find({ userId }).sort({ createdAt: 1 }),
  ]);
  return {
    mode: 'personal',
    profile: { name: user.name, email: user.email, profilePicture: user.profilePicture, currency: user.currency },
    account: account.toJSON(),
    transactions: plain(transactions),
    recurring: plain(recurring),
    events: plain(events),
    scenarios: plain(scenarios),
    goals: plain(goals),
    settings: { lowBalanceThreshold: user.lowBalanceThreshold ?? 5000, currency: user.currency, theme: user.theme },
  };
}
