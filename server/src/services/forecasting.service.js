import { buildCashflow } from '../../../shared/engine/dashboard.js';
import { loadState } from './state.service.js';
import { today } from '../utils/today.js';

export async function getCashflow(user, { horizon, includeDiscretionary }) {
  const state = await loadState(user);
  return buildCashflow(state, today(), { horizonDays: horizon, includeDiscretionary, lowBalanceThreshold: state.settings.lowBalanceThreshold });
}
