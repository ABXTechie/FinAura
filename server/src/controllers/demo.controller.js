import { ok } from '../utils/http.js';
import { getDemoData } from '../services/demo.service.js';
import { answerQuestion } from '../services/ai/assistant.service.js';
import { today } from '../utils/today.js';

export const data = (_req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  ok(res, getDemoData());
};

// Uses the visitor's in-browser copy of the demo data when provided (so their temporary
// edits are reflected) — nothing is persisted and no real user data is ever read.
export const ask = async (req, res) => {
  const { question, history, state } = req.valid.body;
  const base = getDemoData();
  const merged = state ? { ...base, ...state, account: { ...base.account, ...state.account } } : base;
  ok(res, await answerQuestion(merged, today(), { question, history }));
};
