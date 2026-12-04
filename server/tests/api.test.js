import { describe, test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { setup, teardown, resetDb, auth } from './helpers.js';

let app;
before(async () => {
  app = await setup();
});
after(teardown);
beforeEach(resetDb);

const expense = (over = {}) => ({ type: 'expense', amount: 450, category: 'Food', merchant: 'Swiggy', date: '2026-12-02', ...over });

describe('authentication middleware', () => {
  test('rejects requests without a token', async () => {
    const r = await request(app).get('/api/transactions');
    assert.equal(r.status, 401);
    assert.equal(r.body.success, false);
    assert.equal(r.body.error.code, 'UNAUTHORIZED');
  });
  test('rejects an invalid token', async () => {
    const r = await request(app).get('/api/transactions').set('Authorization', 'Bearer forged');
    assert.equal(r.status, 401);
  });
  test('rejects dev tokens when local dev mode is off', async () => {
    const r = await request(app).get('/api/transactions').set('Authorization', 'Bearer dev:alice');
    assert.equal(r.status, 401);
  });
  test('creates the user and a primary account from the verified token', async () => {
    const r = await request(app).post('/api/auth/session').set(auth('alice'));
    assert.equal(r.status, 200);
    assert.equal(r.body.data.user.firebaseUid, 'uid-alice');
    assert.equal(r.body.data.account.openingBalance, 0);
    assert.equal(r.body.data.isNew, true);
  });
  test('ignores a userId supplied by the client', async () => {
    const r = await request(app).post('/api/transactions').set(auth('alice')).send({ ...expense(), userId: '000000000000000000000000' });
    assert.equal(r.status, 400); // strict schema rejects unknown fields
  });
});

describe('transactions CRUD', () => {
  test('create, list, filter, search, sort, update, delete', async () => {
    const a = auth('alice');
    const c1 = await request(app).post('/api/transactions').set(a).send(expense());
    assert.equal(c1.status, 201);
    await request(app).post('/api/transactions').set(a).send(expense({ amount: 1800, category: 'Groceries', merchant: 'BigBasket', date: '2026-11-28' })).expect(201);
    await request(app).post('/api/transactions').set(a).send({ type: 'income', amount: 65000, category: 'Salary', merchant: 'Salary', date: '2026-12-01' }).expect(201);

    let r = await request(app).get('/api/transactions').set(a);
    assert.equal(r.body.data.total, 3);
    assert.deepEqual(r.body.data.items.map((t) => t.date), ['2026-12-02', '2026-12-01', '2026-11-28']);

    r = await request(app).get('/api/transactions?type=expense&sort=amount&order=desc').set(a);
    assert.deepEqual(r.body.data.items.map((t) => t.amount), [1800, 450]);
    r = await request(app).get('/api/transactions?q=bigbas').set(a);
    assert.equal(r.body.data.items[0].merchant, 'BigBasket');
    r = await request(app).get('/api/transactions?from=2026-12-01&to=2026-12-31&category=Food').set(a);
    assert.equal(r.body.data.total, 1);

    const id = c1.body.data.id;
    r = await request(app).patch(`/api/transactions/${id}`).set(a).send({ amount: 520, notes: 'dinner' });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.amount, 520);
    r = await request(app).delete(`/api/transactions/${id}`).set(a);
    assert.equal(r.status, 200);
    r = await request(app).get('/api/transactions').set(a);
    assert.equal(r.body.data.total, 2);
  });

  test('validation: amount, date, and category/type consistency', async () => {
    const a = auth('alice');
    assert.equal((await request(app).post('/api/transactions').set(a).send(expense({ amount: -5 }))).status, 400);
    assert.equal((await request(app).post('/api/transactions').set(a).send(expense({ date: '2026-02-30' }))).status, 400);
    const r = await request(app).post('/api/transactions').set(a).send(expense({ category: 'Salary' }));
    assert.equal(r.status, 400);
    assert.match(r.body.error.message, /category/i);
    assert.equal((await request(app).patch('/api/transactions/not-an-id').set(a).send({ amount: 5 })).status, 404);
  });

  test('duplicate requests: idempotent replay and rapid identical submission', async () => {
    const a = auth('alice');
    const body = expense({ clientRequestId: 'req-12345678' });
    const r1 = await request(app).post('/api/transactions').set(a).send(body);
    const r2 = await request(app).post('/api/transactions').set(a).send(body);
    assert.equal(r1.status, 201);
    assert.equal(r2.status, 200);
    assert.equal(r2.body.data.replayed, true);
    assert.equal(r2.body.data.id, r1.body.data.id);
    const r3 = await request(app).post('/api/transactions').set(a).send(expense());
    assert.equal(r3.status, 409);
    assert.equal(r3.body.error.code, 'CONFLICT');
    const list = await request(app).get('/api/transactions').set(a);
    assert.equal(list.body.data.total, 1);
  });

  test('users can never see or change each other’s records', async () => {
    const created = await request(app).post('/api/transactions').set(auth('alice')).send(expense());
    const id = created.body.data.id;
    const bobList = await request(app).get('/api/transactions').set(auth('bob'));
    assert.equal(bobList.body.data.total, 0);
    assert.equal((await request(app).patch(`/api/transactions/${id}`).set(auth('bob')).send({ amount: 1 })).status, 404);
    assert.equal((await request(app).delete(`/api/transactions/${id}`).set(auth('bob'))).status, 404);
    const still = await request(app).get('/api/transactions').set(auth('alice'));
    assert.equal(still.body.data.items[0].amount, 450);
  });
});

describe('recurring, events, scenarios and computed views', () => {
  test('analytics, cash flow, health and simulation agree with stored data', async () => {
    const a = auth('alice');
    const accounts = await request(app).get('/api/accounts').set(a);
    await request(app).patch(`/api/accounts/${accounts.body.data[0].id}`).set(a).send({ openingBalance: 20000 }).expect(200);
    await request(app).post('/api/transactions').set(a).send({ type: 'income', amount: 50000, category: 'Salary', merchant: 'Salary', date: '2026-12-01' }).expect(201);
    await request(app).post('/api/transactions').set(a).send(expense({ amount: 1000 })).expect(201);
    const rec = await request(app).post('/api/recurring').set(a).send({ name: 'Netflix', amount: 649, frequency: 'monthly', nextBillingDate: '2026-12-12', category: 'Subscriptions' });
    assert.equal(rec.status, 201);
    await request(app).post('/api/financial-events').set(a).send({ title: 'Rent', amount: 18000, eventType: 'bill', date: '2026-12-05', recurrence: 'monthly' }).expect(201);

    const ov = await request(app).get('/api/analytics/overview?preset=this_month').set(a);
    assert.equal(ov.status, 200);
    assert.equal(ov.body.data.balance.current, 69000);
    assert.equal(ov.body.data.period.income, 50000);
    assert.equal(ov.body.data.period.expenses, 1000);
    assert.equal(ov.body.data.recurringMonthly, 649);

    const cf = await request(app).get('/api/cashflow?horizon=30&includeDiscretionary=false').set(a);
    assert.equal(cf.body.data.checkpoints[7], 69000 - 18000);
    assert.equal(cf.body.data.checkpoints[30], 69000 - 18000 - 649); // next rent falls on 5 Jan, day 32

    const sim = await request(app).post('/api/scenarios/simulate').set(a).send({ scenarios: [{ name: 'Laptop', scenarioType: 'purchase', amount: 60000, startDate: '2026-12-06' }], horizonDays: 30, includeDiscretionary: false });
    assert.equal(sim.status, 200);
    assert.equal(sim.body.data.comparison.endDifference, -60000);
    assert.ok(sim.body.data.warnings.length > 0);

    const saved = await request(app).post('/api/scenarios').set(a).send({ name: 'Cancel Netflix', scenarioType: 'cancel_recurring', startDate: '2026-12-04', targetId: rec.body.data.id });
    assert.equal(saved.status, 201);
    const sim2 = await request(app).post('/api/scenarios/simulate').set(a).send({ scenarioIds: [saved.body.data.id], horizonDays: 30, includeDiscretionary: false });
    assert.equal(sim2.body.data.comparison.endDifference, 649);

    const h = await request(app).get('/api/financial-health').set(a);
    assert.equal(h.status, 200);
    assert.ok(h.body.data.score >= 0 && h.body.data.score <= 100);
    assert.equal(h.body.data.metrics.length, 5);

    const ai = await request(app).post('/api/ai/ask').set(a).send({ question: 'How much am I spending on subscriptions annually?' });
    assert.equal(ai.status, 200);
    assert.equal(ai.body.data.source, 'engine');
    assert.match(ai.body.data.answer, /₹7,788/);
  });

  test('scenario validation requires a target for cancellations', async () => {
    const r = await request(app).post('/api/scenarios').set(auth('alice')).send({ name: 'x', scenarioType: 'cancel_recurring', startDate: '2026-12-04' });
    assert.equal(r.status, 400);
  });

  test('deleting financial data removes every record for that user only', async () => {
    await request(app).post('/api/transactions').set(auth('alice')).send(expense()).expect(201);
    await request(app).post('/api/transactions').set(auth('bob')).send(expense()).expect(201);
    await request(app).delete('/api/users/me/data').set(auth('alice')).expect(200);
    assert.equal((await request(app).get('/api/transactions').set(auth('alice'))).body.data.total, 0);
    assert.equal((await request(app).get('/api/transactions').set(auth('bob'))).body.data.total, 1);
  });

  test('sample data import is private to the importing user', async () => {
    const r = await request(app).post('/api/users/me/sample-data').set(auth('alice'));
    assert.equal(r.status, 201);
    assert.ok((await request(app).get('/api/transactions?limit=500').set(auth('alice'))).body.data.total >= 60);
    assert.equal((await request(app).get('/api/transactions').set(auth('bob'))).body.data.total, 0);
  });
});

describe('public demo isolation', () => {
  test('demo data is served without auth and never writes to the database', async () => {
    const mongoose = (await import('mongoose')).default;
    const r = await request(app).get('/api/demo/data');
    assert.equal(r.status, 200);
    assert.equal(r.body.data.mode, 'demo');
    assert.ok(r.body.data.transactions.length >= 60);
    const counts = await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.countDocuments()));
    assert.equal(counts.reduce((a, b) => a + b, 0), 0);
  });
  test('demo assistant uses the demo dataset and visitor edits without persisting them', async () => {
    const r = await request(app).post('/api/demo/ai/ask').send({ question: 'What happens if I save ₹5,000 every month?' });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.intent, 'savings_simulation');
    const edited = await request(app)
      .post('/api/demo/ai/ask')
      .send({ question: 'How much am I spending on subscriptions annually?', state: { account: { openingBalance: 0 }, transactions: [], recurring: [{ id: 'x', name: 'Netflix', amount: 649, frequency: 'monthly', nextBillingDate: '2026-12-12', category: 'Subscriptions' }], events: [] } });
    assert.match(edited.body.data.answer, /₹7,788/);
  });
  test('the demo exposes no write endpoints and no private data', async () => {
    assert.ok([401, 404].includes((await request(app).post('/api/demo/transactions').send(expense())).status));
    await request(app).post('/api/transactions').set(auth('alice')).send(expense({ merchant: 'Private merchant' })).expect(201);
    const r = await request(app).get('/api/demo/data');
    assert.ok(!JSON.stringify(r.body).includes('Private merchant'));
  });
  test('unknown routes return a consistent 404 body', async () => {
    const r = await request(app).get('/api/nope');
    assert.equal(r.status, 401); // private namespace: auth is checked first, revealing nothing
    const r2 = await request(app).get('/nope');
    assert.equal(r2.status, 404);
    assert.equal(r2.body.error.code, 'NOT_FOUND');
  });
});

describe('savings goals', () => {
  test('create a goal, contribute, and see progress, savings rate and forecast update', async () => {
    const a = auth('alice');
    const accounts = await request(app).get('/api/accounts').set(a);
    await request(app).patch(`/api/accounts/${accounts.body.data[0].id}`).set(a).send({ openingBalance: 50000 }).expect(200);
    await request(app).post('/api/transactions').set(a).send({ type: 'income', amount: 60000, category: 'Salary', merchant: 'Salary', date: '2026-12-01' }).expect(201);
    const g = await request(app).post('/api/goals').set(a).send({ name: 'Goa trip', goalType: 'travel', targetAmount: 30000, targetDate: '2027-06-04', initialAmount: 2000, plan: { amount: 5000, day: 10 } });
    assert.equal(g.status, 201);
    const id = g.body.data.id;

    const c = await request(app).post(`/api/goals/${id}/contributions`).set(a).send({ amount: 4000, date: '2026-12-02', clientRequestId: 'contrib-12345' });
    assert.equal(c.status, 201);
    assert.equal(c.body.data.category, 'Savings');
    assert.equal(c.body.data.goalId, id);
    const again = await request(app).post(`/api/goals/${id}/contributions`).set(a).send({ amount: 4000, date: '2026-12-02', clientRequestId: 'contrib-12345' });
    assert.equal(again.status, 200); // idempotent replay

    const s = await request(app).get('/api/goals/summary').set(a);
    assert.equal(s.status, 200);
    const goal = s.body.data.goals[0];
    assert.equal(goal.saved, 6000);
    assert.equal(goal.track, 'on_track');
    assert.ok(goal.affordability.fits);

    const ov = await request(app).get('/api/analytics/overview?preset=this_month').set(a);
    assert.equal(ov.body.data.balance.current, 50000 + 60000 - 4000); // the transfer leaves the account…
    assert.equal(ov.body.data.period.expenses, 0); // …but is not spending
    assert.equal(ov.body.data.period.saved, 4000);

    const cf = await request(app).get('/api/cashflow?horizon=30&includeDiscretionary=false').set(a);
    assert.ok(cf.body.data.scheduled.some((i) => i.kind === 'goal' && i.date === '2026-12-10' && i.amount === -5000));
  });

  test('goals are private and contributions require an owned goal', async () => {
    const g = await request(app).post('/api/goals').set(auth('alice')).send({ name: 'Bike', targetAmount: 90000 });
    const id = g.body.data.id;
    assert.equal((await request(app).get('/api/goals').set(auth('bob'))).body.data.length, 0);
    assert.equal((await request(app).post(`/api/goals/${id}/contributions`).set(auth('bob')).send({ amount: 100, date: '2026-12-01' })).status, 404);
    assert.equal((await request(app).patch(`/api/goals/${id}`).set(auth('bob')).send({ name: 'x' })).status, 404);
    // a transaction cannot be linked to someone else's goal, or to a non-savings category
    assert.equal((await request(app).post('/api/transactions').set(auth('bob')).send({ ...expense({ category: 'Savings', merchant: 'x' }), goalId: id })).status, 404);
    assert.equal((await request(app).post('/api/transactions').set(auth('alice')).send({ ...expense(), goalId: id })).status, 400);
  });

  test('deleting a goal keeps its transfers but unlinks them; validation works', async () => {
    const a = auth('alice');
    const g = await request(app).post('/api/goals').set(a).send({ name: 'Laptop', targetAmount: 60000 });
    await request(app).post(`/api/goals/${g.body.data.id}/contributions`).set(a).send({ amount: 1000, date: '2026-12-01' }).expect(201);
    await request(app).delete(`/api/goals/${g.body.data.id}`).set(a).expect(200);
    const txs = (await request(app).get('/api/transactions').set(a)).body.data.items;
    assert.equal(txs.length, 1);
    assert.equal(txs[0].goalId, undefined);
    assert.equal((await request(app).post('/api/goals').set(a).send({ name: '', targetAmount: 0 })).status, 400);
    assert.equal((await request(app).post('/api/goals').set(a).send({ name: 'x', targetAmount: 100, plan: { amount: 10, day: 31 } })).status, 400);
  });
});
