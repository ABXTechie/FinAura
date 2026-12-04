import { RecurringPayment } from '../models/index.js';
import { buildRecurring } from '../../../shared/engine/dashboard.js';
import { effectiveNextDate } from '../../../shared/engine/recurring.js';
import { loadState } from './state.service.js';
import { makeCrudService } from './crud.service.js';
import { today } from '../utils/today.js';

export const recurringCrud = makeCrudService(RecurringPayment, 'Recurring payment');

export async function getRecurringSummary(user) {
  const state = await loadState(user);
  return buildRecurring(state, today());
}

/** Rolls stale nextBillingDate values forward to the next occurrence (run daily by cron). */
export async function rollForwardBillingDates(asOf = today()) {
  const stale = await RecurringPayment.find({ status: 'active', nextBillingDate: { $lt: asOf } });
  let updated = 0;
  for (const r of stale) {
    const next = effectiveNextDate(r.toJSON(), asOf);
    if (next && next !== r.nextBillingDate) {
      r.nextBillingDate = next;
      await r.save();
      updated++;
    } else if (!next) {
      r.status = 'cancelled';
      await r.save();
      updated++;
    }
  }
  return updated;
}
