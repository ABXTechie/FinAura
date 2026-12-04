import { ok } from '../utils/http.js';
import { loadState } from '../services/state.service.js';
import { isFirebaseReady, initFirebase } from '../config/firebase.js';
import { env } from '../config/env.js';
import { aiStatus } from '../services/ai/provider.js';

export const session = async (req, res) => {
  const state = await loadState(req.user);
  ok(res, { user: req.user.toJSON(), account: state.account, isNew: state.transactions.length === 0 && state.recurring.length === 0 });
};

export const config = (_req, res) => {
  initFirebase();
  ok(res, { firebaseAdmin: isFirebaseReady(), devAuth: env.AUTH_DEV_MODE, ai: aiStatus() });
};
