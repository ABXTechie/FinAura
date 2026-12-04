import { Scenario } from '../models/index.js';
import { buildSimulation } from '../../../shared/engine/dashboard.js';
import { loadState } from './state.service.js';
import { makeCrudService } from './crud.service.js';
import { today } from '../utils/today.js';
import { badRequest } from '../utils/http.js';

export const scenarioCrud = makeCrudService(Scenario, 'Scenario');

export async function runSimulation(user, { scenarioIds, scenarios, horizonDays, includeDiscretionary }) {
  const state = await loadState(user);
  let selected = [];
  if (scenarioIds?.length) {
    selected = state.scenarios.filter((s) => scenarioIds.includes(s.id));
    if (selected.length !== scenarioIds.length) throw badRequest('One or more scenarios were not found');
  }
  if (scenarios?.length) selected = [...selected, ...scenarios.map((s, i) => ({ id: s.id || `inline-${i}`, ...s }))];
  return buildSimulation(state, today(), selected, { horizonDays, includeDiscretionary });
}
