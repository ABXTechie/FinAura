import { todayISO } from '../../../shared/engine/dates.js';
import { env } from '../config/env.js';

/** "Today" in the app's timezone. Tests may pin it with FINAURA_TODAY. */
export function today() {
  return process.env.FINAURA_TODAY || todayISO(env.TIMEZONE);
}
