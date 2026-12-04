import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  addMonths, addDays, resolveRange, balanceAsOf, totals, byCategory, monthlySeries, categoryChanges,
  occurrencesBetween, monthlyEquivalent, yearlyEquivalent, nextOccurrenceOnOrAfter,
  forecast, expandScheduled, estimateDailyDiscretionary, simulate, scenarioItems, compareScenarios,
  computeHealth, scale, summarizeRecurring, detectDuplicates, detectPriceChanges,
  findRecentDuplicate, suggestCategory, formatINR, generateDemoData, buildOverview, buildCashflow,
  buildHealth, buildRecurring, groundQuestion, detectIntent, parseAmount, isISODate,
  goalSaved, evaluateGoal, goalPlanItems, goalAffordability, buildGoals,
} from '../index.js';

const tx = (date, type, amount, category = type === 'income' ? 'Salary' : 'Food', merchant = 'X') => ({ id: `${date}-${type}-${amount}-${merchant}`, date, type, amount, category, merchant });

describe('dates', () => {
  test('addMonths clamps to month end and handles leap years', () => {
    assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
    assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
    assert.equal(addMonths('2026-12-15', 1), '2027-01-15');
    assert.equal(addMonths('2026-03-31', -1), '2026-02-28');
  });
  test('isISODate validates real calendar dates', () => {
    assert.ok(isISODate('2026-02-28'));
    assert.ok(!isISODate('2026-02-30'));
    assert.ok(!isISODate('28/02/2026'));
  });
  test('resolveRange presets', () => {
    const r = resolveRange('this_month', '2026-12-04');
    assert.deepEqual([r.from, r.to], ['2026-12-01', '2026-12-04']);
    assert.deepEqual([r.previous.from, r.previous.to], ['2026-11-01', '2026-11-04']);
    const lm = resolveRange('last_month', '2026-03-10');
    assert.deepEqual([lm.from, lm.to], ['2026-02-01', '2026-02-28']);
    assert.deepEqual([lm.previous.from, lm.previous.to], ['2026-01-01', '2026-01-31']);
    const c = resolveRange('custom', '2026-12-04', { from: '2026-11-30', to: '2026-11-01' });
    assert.deepEqual([c.from, c.to], ['2026-11-01', '2026-11-30']);
  });
});

describe('balance & analytics', () => {
  const txs = [tx('2026-10-31', 'expense', 500), tx('2026-11-01', 'income', 65000), tx('2026-11-01', 'expense', 18000, 'Rent'), tx('2026-11-30', 'expense', 1200), tx('2026-12-01', 'income', 65000)];
  test('balance includes only transactions up to and including the date', () => {
    assert.equal(balanceAsOf(10000, txs, '2026-10-30'), 10000);
    assert.equal(balanceAsOf(10000, txs, '2026-10-31'), 9500);
    assert.equal(balanceAsOf(10000, txs, '2026-11-30'), 9500 + 65000 - 18000 - 1200);
  });
  test('negative balances are allowed and exact', () => {
    assert.equal(balanceAsOf(0, [tx('2026-01-01', 'expense', 100.1), tx('2026-01-02', 'expense', 0.2)], '2026-01-05'), -100.3);
  });
  test('month boundaries are respected in monthly series', () => {
    const s = monthlySeries(txs, '2026-10-01', '2026-12-31');
    assert.deepEqual(s.map((m) => [m.month, m.income, m.expenses]), [['2026-10', 0, 500], ['2026-11', 65000, 19200], ['2026-12', 65000, 0]]);
  });
  test('totals with missing income gives null savings rate; zero expenses gives 100%', () => {
    assert.equal(totals([tx('2026-01-01', 'expense', 10)]).savingsRate, null);
    assert.equal(totals([tx('2026-01-01', 'income', 10)]).savingsRate, 1);
    assert.deepEqual(totals([]), { income: 0, expenses: 0, saved: 0, net: 0, savingsRate: null, count: 0 });
  });
  test('category breakdown shares sum to 1', () => {
    const cats = byCategory(txs);
    assert.equal(cats[0].category, 'Rent');
    assert.ok(Math.abs(cats.reduce((a, c) => a + c.share, 0) - 1) < 1e-9);
  });
  test('category changes rank increases first', () => {
    const ch = categoryChanges([tx('2026-11-02', 'expense', 900, 'Food'), tx('2026-11-03', 'expense', 50, 'Travel')], [tx('2026-10-02', 'expense', 300, 'Food'), tx('2026-10-03', 'expense', 500, 'Travel')]);
    assert.equal(ch[0].category, 'Food');
    assert.equal(ch[0].change, 600);
    assert.equal(ch[0].changePct, 2);
  });
});

describe('recurrence', () => {
  test('monthly schedules anchored on the 31st do not drift', () => {
    assert.deepEqual(occurrencesBetween('2026-01-31', 'monthly', '2026-01-01', '2026-04-30'), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  });
  test('weekly, quarterly and yearly frequencies', () => {
    assert.equal(occurrencesBetween('2026-01-01', 'weekly', '2026-01-01', '2026-01-31').length, 5);
    assert.deepEqual(occurrencesBetween('2026-01-15', 'quarterly', '2026-01-01', '2026-12-31'), ['2026-01-15', '2026-04-15', '2026-07-15', '2026-10-15']);
    assert.deepEqual(occurrencesBetween('2024-02-29', 'yearly', '2025-01-01', '2028-12-31'), ['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
  });
  test('end dates and one-time events', () => {
    assert.equal(occurrencesBetween('2026-01-07', 'monthly', '2026-01-01', '2027-12-31', { endDate: '2026-06-07' }).length, 6);
    assert.deepEqual(occurrencesBetween('2026-05-01', 'none', '2026-01-01', '2026-12-31'), ['2026-05-01']);
    assert.deepEqual(occurrencesBetween('2026-05-01', 'none', '2026-06-01', '2026-12-31'), []);
  });
  test('stale next billing dates roll forward', () => {
    assert.equal(nextOccurrenceOnOrAfter('2026-01-12', 'monthly', '2026-12-04'), '2026-12-12');
    assert.equal(nextOccurrenceOnOrAfter('2026-01-12', 'monthly', '2026-12-12'), '2026-12-12');
  });
  test('monthly / yearly equivalents', () => {
    assert.equal(monthlyEquivalent(1200, 'yearly'), 100);
    assert.equal(monthlyEquivalent(300, 'quarterly'), 100);
    assert.equal(monthlyEquivalent(120, 'weekly'), 520);
    assert.equal(yearlyEquivalent(649, 'monthly'), 7788);
  });
});

describe('recurring intelligence', () => {
  const rec = [
    { id: 'a', name: 'YouTube Premium', amount: 149, frequency: 'monthly', nextBillingDate: '2026-12-08', category: 'Subscriptions', status: 'active' },
    { id: 'b', name: 'YouTube Music', amount: 119, frequency: 'monthly', nextBillingDate: '2026-12-22', category: 'Subscriptions', status: 'active' },
    { id: 'c', name: 'Netflix', amount: 649, frequency: 'monthly', nextBillingDate: '2026-12-12', category: 'Subscriptions', status: 'active' },
    { id: 'd', name: 'Amazon Prime', amount: 1499, frequency: 'yearly', nextBillingDate: '2027-01-10', category: 'Subscriptions', status: 'active' },
    { id: 'e', name: 'Old gym', amount: 999, frequency: 'monthly', nextBillingDate: '2026-12-01', category: 'Subscriptions', status: 'cancelled' },
  ];
  test('duplicate detection groups overlapping services only', () => {
    const d = detectDuplicates(rec);
    assert.equal(d.length, 1);
    assert.deepEqual(d[0].ids.sort(), ['a', 'b']);
  });
  test('price change detection uses strict payee history', () => {
    const history = [tx('2026-10-12', 'expense', 499, 'Subscriptions', 'Netflix'), tx('2026-11-12', 'expense', 649, 'Subscriptions', 'Netflix'), tx('2026-11-20', 'expense', 2960, 'Shopping', 'Amazon')];
    const p = detectPriceChanges(rec, history);
    assert.equal(p.length, 1);
    assert.equal(p[0].name, 'Netflix');
    assert.equal(p[0].change, 150);
  });
  test('summary excludes cancelled payments', () => {
    const s = summarizeRecurring(rec, [], '2026-12-04');
    assert.equal(s.activeCount, 4);
    assert.equal(s.monthlyTotal, 149 + 119 + 649 + 124.92);
    assert.ok(s.upcoming.every((u) => u.date >= '2026-12-04'));
  });
});

describe('forecasting', () => {
  const recurring = [{ id: 'r', name: 'Rent', amount: 18000, frequency: 'monthly', nextBillingDate: '2026-12-05', category: 'Rent', status: 'active' }];
  const events = [
    { id: 's', title: 'Salary', amount: 65000, eventType: 'income', date: '2026-01-01', recurrence: 'monthly', status: 'scheduled' },
    { id: 'i', title: 'Insurance', amount: 12000, eventType: 'bill', date: '2026-12-20', recurrence: 'none', status: 'scheduled' },
    { id: 'x', title: 'Done', amount: 999, eventType: 'bill', date: '2026-12-10', recurrence: 'none', status: 'completed' },
  ];
  test('projected balance = start + income − expenses on scheduled dates', () => {
    const f = forecast({ currentBalance: 20000, today: '2026-12-04', horizonDays: 30, recurring, events, includeDiscretionary: false });
    assert.equal(f.checkpoints[7], 2000); // rent on the 5th
    assert.equal(f.checkpoints[30], 20000 - 18000 - 12000 + 65000); // salary on 1 Jan
    assert.deepEqual(f.lowest, { date: '2026-12-20', balance: -10000 });
    assert.equal(f.warnings[0].type, 'negative');
    assert.equal(f.availableToSpend, 20000 - 18000 - 12000);
  });
  test('completed events are ignored and items are estimated', () => {
    const items = expandScheduled({ recurring, events, from: '2026-12-04', to: '2027-01-03' });
    assert.ok(!items.some((i) => i.title === 'Done'));
    assert.ok(items.every((i) => i.estimated));
  });
  test('multiple recurring payments with different frequencies', () => {
    const rec = [
      { id: 'w', name: 'Laundry', amount: 100, frequency: 'weekly', nextBillingDate: '2026-12-05', category: 'Other' },
      { id: 'q', name: 'Fiber', amount: 2000, frequency: 'quarterly', nextBillingDate: '2026-12-15', category: 'Utilities' },
      { id: 'y', name: 'Prime', amount: 1500, frequency: 'yearly', nextBillingDate: '2027-03-01', category: 'Subscriptions' },
    ];
    const f = forecast({ currentBalance: 10000, today: '2026-12-04', horizonDays: 30, recurring: rec, includeDiscretionary: false });
    assert.equal(f.endBalance, 10000 - 5 * 100 - 2000);
  });
  test('discretionary estimate excludes scheduled payees and recurring categories', () => {
    const history = [tx('2026-11-01', 'expense', 900, 'Food', 'Swiggy'), tx('2026-11-05', 'expense', 18000, 'Rent', 'Rent'), tx('2026-11-30', 'expense', 2100, 'Shopping', 'Amazon')];
    const e = estimateDailyDiscretionary({ transactions: history, recurring: [{ name: 'Amazon Prime' }], today: '2026-12-01' });
    assert.equal(e.daily, 100); // (900 + 2100) / 30 days
  });
  test('no data → flat forecast', () => {
    const f = forecast({ currentBalance: 0, today: '2026-12-04', horizonDays: 15 });
    assert.equal(f.endBalance, 0);
    assert.equal(f.days.length, 16);
  });
});

describe('what-if simulation', () => {
  const base = { currentBalance: 30000, today: '2026-12-04', recurring: [{ id: 'n', name: 'Netflix', amount: 649, frequency: 'monthly', nextBillingDate: '2026-12-12', category: 'Subscriptions' }], events: [{ id: 's', title: 'Salary', amount: 50000, eventType: 'income', date: '2027-01-01', recurrence: 'monthly' }], includeDiscretionary: false, lowBalanceThreshold: 5000 };
  test('one-time purchase reduces balance from its date only', () => {
    const r = simulate(base, [{ id: 'p', name: 'Phone', scenarioType: 'purchase', amount: 25000, startDate: '2026-12-10' }], 30);
    assert.equal(r.series.find((d) => d.date === '2026-12-09').difference, 0);
    assert.equal(r.series.find((d) => d.date === '2026-12-10').difference, -25000);
    assert.equal(r.comparison.endDifference, -25000);
    assert.equal(r.comparison.monthlyImpact, 0);
  });
  test('large purchase surfaces negative balance warnings and obligations at risk', () => {
    const r = simulate(base, [{ id: 'p', name: 'Laptop', scenarioType: 'purchase', amount: 60000, startDate: '2026-12-05' }], 30);
    assert.ok(r.comparison.negativeDays > 0);
    assert.equal(r.warnings[0].severity, 'critical');
    assert.equal(r.comparison.obligationsAtRisk[0].title, 'Netflix');
  });
  test('EMI respects duration', () => {
    const items = scenarioItems({ id: 'e', name: 'EMI', scenarioType: 'emi', amount: 5000, startDate: '2026-12-10', frequency: 'monthly', duration: 3 }, '2026-12-01', '2027-12-31');
    assert.deepEqual(items.map((i) => i.date), ['2026-12-10', '2027-01-10', '2027-02-10']);
  });
  test('cancelling a recurring payment adds its amount back', () => {
    const r = simulate(base, [{ id: 'c', name: 'Cancel Netflix', scenarioType: 'cancel_recurring', targetId: 'n', startDate: '2026-12-04' }], 60);
    assert.equal(r.comparison.endDifference, 649 * 2);
    assert.equal(r.comparison.monthlyImpact, 649);
  });
  test('savings scenario tracks accumulated savings and income change is positive', () => {
    const r = simulate(base, [{ id: 's', name: 'Save', scenarioType: 'savings', amount: 3000, startDate: '2026-12-05', frequency: 'monthly' }], 90);
    assert.equal(r.comparison.savingsAccumulated, 9000);
    const inc = simulate(base, [{ id: 'i', name: 'Raise', scenarioType: 'income_change', amount: 5000, startDate: '2027-01-01', frequency: 'monthly' }], 30);
    assert.equal(inc.comparison.endDifference, 5000);
  });
  test('comparison returns one row per scenario plus combined', () => {
    const scenarios = [
      { id: 'a', name: 'A', scenarioType: 'purchase', amount: 1000, startDate: '2026-12-05' },
      { id: 'b', name: 'B', scenarioType: 'subscription', amount: 500, startDate: '2026-12-05', frequency: 'monthly' },
    ];
    const c = compareScenarios(base, scenarios, 30);
    assert.equal(c.individual.length, 2);
    assert.equal(c.combined.comparison.endDifference, c.individual[0].endDifference + c.individual[1].endDifference);
  });
});

describe('financial health', () => {
  test('scale interpolates and clamps', () => {
    assert.equal(scale(-1, [[0, 0], [1, 100]]), 0);
    assert.equal(scale(0.5, [[0, 0], [1, 100]]), 50);
    assert.equal(scale(5, [[0, 0], [1, 100]]), 100);
  });
  test('weights sum to 1 and contributions add up to the score', () => {
    const demo = generateDemoData('2026-12-04');
    const h = computeHealth({ ...demo, asOf: '2026-12-04' });
    assert.ok(Math.abs(h.metrics.reduce((a, m) => a + m.weight, 0) - 1) < 1e-9);
    assert.equal(Math.round(h.metrics.reduce((a, m) => a + m.contribution, 0)), h.score);
    assert.ok(h.score >= 0 && h.score <= 100);
  });
  test('missing income scores savings rate 0 without crashing', () => {
    const h = computeHealth({ account: { openingBalance: 1000 }, transactions: [tx('2026-11-10', 'expense', 500)], recurring: [], events: [], asOf: '2026-12-04' });
    assert.equal(h.metrics.find((m) => m.key === 'savingsRate').score, 0);
  });
  test('zero expenses and no obligations score full marks on those metrics', () => {
    const h = computeHealth({ account: { openingBalance: 1000 }, transactions: [tx('2026-11-01', 'income', 50000)], recurring: [], events: [], asOf: '2026-12-04' });
    assert.equal(h.metrics.find((m) => m.key === 'emergencyFund').score, 100);
    assert.equal(h.metrics.find((m) => m.key === 'obligations').score, 100);
    assert.equal(h.metrics.find((m) => m.key === 'savingsRate').score, 100);
  });
});

describe('duplicates & categorisation', () => {
  test('recent identical submission is a duplicate; older one is not', () => {
    const now = Date.parse('2026-12-04T10:00:30Z');
    const existing = [{ ...tx('2026-12-04', 'expense', 250, 'Food', 'Swiggy'), createdAt: '2026-12-04T10:00:10Z' }];
    assert.ok(findRecentDuplicate(tx('2026-12-04', 'expense', 250, 'Food', 'swiggy'), existing, now));
    assert.equal(findRecentDuplicate(tx('2026-12-04', 'expense', 251, 'Food', 'Swiggy'), existing, now), null);
    assert.equal(findRecentDuplicate(tx('2026-12-04', 'expense', 250, 'Food', 'Swiggy'), existing, now + 60_000), null);
  });
  test('merchant-based suggestions', () => {
    assert.equal(suggestCategory('Swiggy order #123').category, 'Food');
    assert.equal(suggestCategory('Uber trip').category, 'Transport');
    assert.equal(suggestCategory('Netflix').category, 'Subscriptions');
    assert.equal(suggestCategory('October salary', 'income').category, 'Salary');
    assert.equal(suggestCategory('zzz'), null);
  });
  test('Indian currency formatting', () => {
    assert.equal(formatINR(123456), '₹1,23,456');
    assert.equal(formatINR(-2500), '−₹2,500');
    assert.equal(formatINR(250000, { compact: true }), '₹2.5L');
  });
});

describe('demo dataset & assistant grounding', () => {
  test('demo data is deterministic for a given date', () => {
    assert.deepEqual(generateDemoData('2026-12-04'), generateDemoData('2026-12-04'));
  });
  test('demo has a realistic volume of data and consistent views', () => {
    const today = '2026-12-04';
    const d = generateDemoData(today);
    assert.ok(d.transactions.length >= 60);
    assert.ok(d.transactions.every((t) => t.date < today));
    const ov = buildOverview(d, today, { preset: 'last_3_months' });
    const cf = buildCashflow(d, today);
    assert.equal(ov.balance.current, cf.startBalance);
    assert.equal(ov.balance.projected30, cf.checkpoints[30]);
    assert.equal(ov.recurringMonthly, buildRecurring(d, today).monthlyTotal);
    const h = buildHealth(d, today);
    assert.ok(h.history.length >= 3);
  });
  test('the assistant grounds each suggested question in computed facts', () => {
    const today = '2026-12-04';
    const d = generateDemoData(today);
    assert.equal(detectIntent('What happens if I save ₹5,000 every month?'), 'savings_simulation');
    assert.equal(detectIntent('How much money will remain after upcoming bills?'), 'after_bills');
    assert.equal(parseAmount('can I buy a 60k laptop'), 60000);
    assert.equal(parseAmount('₹1.5 lakh'), 150000);
    const g = groundQuestion(d, today, 'How much am I spending on subscriptions annually?');
    assert.equal(g.context.subscriptionsYearly, buildRecurring(d, today).subscriptions.yearly);
    assert.ok(g.fallback.includes(formatINR(g.context.subscriptionsYearly)));
  });
  test('edge: works with completely empty state', () => {
    const empty = { account: { openingBalance: 0 }, transactions: [], recurring: [], events: [] };
    const ov = buildOverview(empty, '2026-12-04');
    assert.equal(ov.balance.current, 0);
    assert.ok(groundQuestion(empty, '2026-12-04', 'Where did my money go?').fallback.length > 0);
    assert.ok(buildHealth(empty, '2026-12-04').score >= 0);
  });
});

test('addDays across year boundary', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

describe('savings goals', () => {
  const today = '2026-12-04';
  const goal = (over = {}) => ({ id: 'g1', name: 'Trip', goalType: 'travel', targetAmount: 30000, targetDate: '2027-06-04', initialAmount: 0, plan: null, status: 'active', ...over });
  const contrib = (date, amount, goalId = 'g1') => ({ id: `c-${date}-${amount}`, date, type: 'expense', category: 'Savings', merchant: 'Goal · Trip', amount, goalId });

  test('contributions count towards the goal and are savings, not spending', () => {
    const txs = [contrib('2026-11-10', 5000), contrib('2026-11-20', 2500), tx('2026-11-01', 'income', 50000), tx('2026-11-02', 'expense', 10000)];
    assert.equal(goalSaved(goal({ initialAmount: 1000 }), txs), 8500);
    const t = totals(txs);
    assert.equal(t.expenses, 10000);
    assert.equal(t.saved, 7500);
    assert.equal(t.savingsRate, 0.8);
    assert.equal(balanceAsOf(0, txs, today), 50000 - 10000 - 7500); // the transfer still leaves the account
    assert.ok(!byCategory(txs).some((c) => c.category === 'Savings'));
  });

  test('required monthly amount, plan pace and on-track status', () => {
    const g = evaluateGoal(goal({ plan: { amount: 6000, day: 10 } }), [contrib('2026-11-10', 6000)], today);
    assert.equal(g.saved, 6000);
    assert.equal(g.requiredMonthly, 4000); // 24,000 over 6 months
    assert.equal(g.paceSource, 'plan');
    assert.equal(g.projectedDate, '2027-03-10'); // 4 more plan transfers: 10 Dec … 10 Mar
    assert.equal(g.track, 'on_track');
  });

  test('history-based pace, late and not-started goals', () => {
    const late = evaluateGoal(goal(), [contrib('2026-10-01', 1500), contrib('2026-11-01', 1500), contrib('2026-11-30', 1500)], today);
    assert.equal(late.paceSource, 'history');
    assert.equal(late.pace, 1500);
    assert.equal(late.track, 'off_track');
    assert.ok(late.monthsLate > 2);
    assert.equal(evaluateGoal(goal(), [], today).track, 'not_started');
    assert.equal(evaluateGoal(goal({ initialAmount: 30000 }), [], today).track, 'achieved');
    assert.equal(evaluateGoal(goal({ targetDate: '2026-11-01', initialAmount: 100 }), [], today).track, 'overdue');
  });

  test('goal plans appear in the forecast and stop once the goal is reached', () => {
    const items = goalPlanItems(goal({ targetAmount: 10000, plan: { amount: 4000, day: 15 } }), [], today, '2027-12-31');
    assert.deepEqual(items.map((i) => [i.date, i.amount]), [['2026-12-15', -4000], ['2027-01-15', -4000], ['2027-02-15', -2000]]);
    const f = forecast({ currentBalance: 20000, today, horizonDays: 90, goals: [goal({ targetAmount: 10000, plan: { amount: 4000, day: 15 } })], includeDiscretionary: false });
    assert.equal(f.endBalance, 10000);
  });

  test('affordability uses the real cash-flow forecast', () => {
    const base = { currentBalance: 20000, today, recurring: [], events: [{ id: 's', title: 'Salary', amount: 30000, eventType: 'income', date: '2027-01-01', recurrence: 'monthly' }, { id: 'r', title: 'Rent', amount: 20000, eventType: 'bill', date: '2027-01-05', recurrence: 'monthly' }], goals: [], transactions: [], includeDiscretionary: false, lowBalanceThreshold: 5000 };
    const g = evaluateGoal(goal({ targetAmount: 60000 }), [], today);
    const a = goalAffordability(g, g, base, today);
    assert.equal(a.monthlyNeeded, 10000);
    assert.equal(a.fits, true);
    assert.ok(a.maxAffordableMonthly >= 10000 && a.maxAffordableMonthly <= 15000);
    const tooMuch = evaluateGoal(goal({ targetAmount: 120000 }), [], today);
    assert.equal(goalAffordability(tooMuch, tooMuch, base, today).fits, false);
  });

  test('emergency-fund savings count towards emergency coverage', () => {
    const txs = [tx('2026-11-01', 'income', 50000), tx('2026-11-05', 'expense', 20000)];
    const without = computeHealth({ account: { openingBalance: 0 }, transactions: txs, goals: [], asOf: today });
    const withFund = computeHealth({ account: { openingBalance: 0 }, transactions: txs, goals: [{ id: 'e', name: 'EF', goalType: 'emergency_fund', targetAmount: 100000, initialAmount: 40000 }], asOf: today });
    assert.equal(withFund.inputs.emergencySaved, 40000);
    assert.ok(withFund.inputs.emergencyMonths > without.inputs.emergencyMonths);
  });

  test('demo goals tell a consistent story', () => {
    const d = generateDemoData(today);
    const g = buildGoals(d, today);
    assert.equal(g.totals.count, 3);
    const byId = Object.fromEntries(g.goals.map((x) => [x.id, x]));
    assert.equal(byId['demo-goal-ladakh'].track, 'on_track');
    assert.equal(byId['demo-goal-macbook'].track, 'not_started');
    assert.equal(byId['demo-goal-macbook'].affordability.fits, false);
    assert.equal(groundQuestion(d, today, 'Am I on track for my savings goals?').intent, 'goals');
  });
});
