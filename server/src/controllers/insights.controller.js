import { ok } from '../utils/http.js';
import { getOverview } from '../services/analytics.service.js';
import { getCashflow } from '../services/forecasting.service.js';
import { getHealth } from '../services/financialHealth.service.js';
import { getRecurringSummary } from '../services/recurring.service.js';
import { runSimulation } from '../services/simulation.service.js';
import { loadState } from '../services/state.service.js';
import { answerQuestion } from '../services/ai/assistant.service.js';
import { today } from '../utils/today.js';

export const overview = async (req, res) => ok(res, await getOverview(req.user, req.valid.query));
export const cashflow = async (req, res) => ok(res, await getCashflow(req.user, req.valid.query));
export const health = async (req, res) => ok(res, await getHealth(req.user));
export const recurringSummary = async (req, res) => ok(res, await getRecurringSummary(req.user));
export const simulate = async (req, res) => ok(res, await runSimulation(req.user, req.valid.body));
export const ask = async (req, res) => ok(res, await answerQuestion(await loadState(req.user), today(), req.valid.body));
