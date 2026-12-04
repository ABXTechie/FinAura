import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiLimiter, demoAiLimiter } from '../middleware/rateLimit.js';
import * as S from '../validators/schemas.js';
import * as auth from '../controllers/auth.controller.js';
import * as users from '../controllers/user.controller.js';
import * as accounts from '../controllers/account.controller.js';
import * as tx from '../controllers/transaction.controller.js';
import * as insights from '../controllers/insights.controller.js';
import * as demo from '../controllers/demo.controller.js';
import { crudController } from '../controllers/crud.controller.js';
import { recurringCrud } from '../services/recurring.service.js';
import { scenarioCrud } from '../services/simulation.service.js';
import { goalCrud } from '../services/goal.service.js';
import { makeCrudService } from '../services/crud.service.js';
import { FinancialEvent } from '../models/index.js';

const api = Router();

api.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } }));

// ---- Public demo (no auth, read-only, never touches user records) ----
const demoRouter = Router();
demoRouter.get('/data', demo.data);
demoRouter.post('/ai/ask', demoAiLimiter, validate(S.demoAskBody), demo.ask);
api.use('/demo', demoRouter);

api.get('/auth/config', auth.config);

// ---- Everything below requires a verified Firebase ID token ----
const priv = Router();
priv.use(requireAuth);

priv.post('/auth/session', auth.session);
priv.get('/auth/me', users.me);

priv.get('/users/me', users.me);
priv.patch('/users/me', validate(S.userUpdate), users.updateMe);
priv.get('/users/me/state', users.state);
priv.delete('/users/me/data', users.deleteData);
priv.post('/users/me/sample-data', users.importSample);
priv.delete('/users/me', users.deleteMe);

priv.get('/accounts', accounts.list);
priv.patch('/accounts/:id', validate(S.accountUpdate), accounts.update);

priv.get('/transactions', validate(S.transactionQuery, 'query'), tx.list);
priv.get('/transactions/suggest-category', tx.suggest);
priv.post('/transactions', validate(S.transactionCreate), tx.create);
priv.patch('/transactions/:id', validate(S.transactionUpdate), tx.update);
priv.delete('/transactions/:id', tx.remove);

const recurring = crudController(recurringCrud);
priv.get('/recurring/summary', insights.recurringSummary);
priv.get('/recurring', recurring.list);
priv.post('/recurring', validate(S.recurringCreate), recurring.create);
priv.patch('/recurring/:id', validate(S.recurringUpdate), recurring.update);
priv.delete('/recurring/:id', recurring.remove);

const events = crudController(makeCrudService(FinancialEvent, 'Financial event', { sort: { date: 1 } }));
priv.get('/financial-events', events.list);
priv.post('/financial-events', validate(S.eventCreate), events.create);
priv.patch('/financial-events/:id', validate(S.eventUpdate), events.update);
priv.delete('/financial-events/:id', events.remove);

const scenarios = crudController(scenarioCrud);
priv.get('/scenarios', scenarios.list);
priv.post('/scenarios/simulate', validate(S.simulateBody), insights.simulate);
priv.post('/scenarios', validate(S.scenarioCreate), scenarios.create);
priv.patch('/scenarios/:id', validate(S.scenarioUpdate), scenarios.update);
priv.delete('/scenarios/:id', scenarios.remove);

const goals = crudController(goalCrud);
priv.get('/goals/summary', insights.goalsSummary);
priv.get('/goals', goals.list);
priv.post('/goals', validate(S.goalCreate), goals.create);
priv.patch('/goals/:id', validate(S.goalUpdate), goals.update);
priv.delete('/goals/:id', goals.remove);
priv.post('/goals/:id/contributions', validate(S.contributionCreate), insights.contribute);

priv.get('/analytics/overview', validate(S.overviewQuery, 'query'), insights.overview);
priv.get('/cashflow', validate(S.cashflowQuery, 'query'), insights.cashflow);
priv.get('/financial-health', insights.health);
priv.post('/ai/ask', aiLimiter, validate(S.askBody), insights.ask);

api.use(priv);

export default api;
