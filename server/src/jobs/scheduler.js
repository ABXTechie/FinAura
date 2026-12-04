import cron from 'node-cron';
import { env } from '../config/env.js';
import { rollForwardBillingDates } from '../services/recurring.service.js';
import { snapshotAllUsers } from '../services/financialHealth.service.js';

/** Daily maintenance: roll recurring billing dates forward and write month-end snapshots. */
export function startScheduler() {
  if (!env.ENABLE_CRON) return null;
  return cron.schedule(
    '15 0 * * *',
    async () => {
      try {
        const rolled = await rollForwardBillingDates();
        const isFirst = new Date().toLocaleDateString('en-CA', { timeZone: env.TIMEZONE }).endsWith('-01');
        const snaps = isFirst ? await snapshotAllUsers() : 0;
        console.log(`[cron] rolled ${rolled} billing dates, wrote ${snaps} snapshots`);
      } catch (err) {
        console.error('[cron] maintenance failed', err);
      }
    },
    { timezone: env.TIMEZONE },
  );
}
