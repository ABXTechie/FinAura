import { buildOverview } from '../../../shared/engine/dashboard.js';
import { loadState } from './state.service.js';
import { today } from '../utils/today.js';

export async function getOverview(user, { preset, from, to }) {
  const state = await loadState(user);
  return buildOverview(state, today(), { preset, custom: { from, to } });
}
