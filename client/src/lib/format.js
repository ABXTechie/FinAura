export { formatINR, formatPct } from '@shared/engine/money.js';
export { formatDate, monthLabel, todayISO, addDays, diffDays, weekdayShort } from '@shared/engine/dates.js';

export function relativeDays(n) {
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n > 1) return `In ${n} days`;
  return `${Math.abs(n)} days ago`;
}
