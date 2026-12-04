// Duplicate-submission guard for manually entered transactions.

import { normalizeName } from './recurring.js';

export const DUPLICATE_WINDOW_MS = 30_000;

export function transactionFingerprint(t) {
  return [t.type, Number(t.amount).toFixed(2), t.date, normalizeName(t.merchant || t.description).join(' '), t.category].join('|');
}

/**
 * Returns an existing transaction that looks like an accidental repeat of `candidate`
 * (identical fingerprint, created within the window), or null.
 */
export function findRecentDuplicate(candidate, existing, now = Date.now(), windowMs = DUPLICATE_WINDOW_MS) {
  const fp = transactionFingerprint(candidate);
  return (
    existing.find((t) => {
      if (transactionFingerprint(t) !== fp) return false;
      const created = t.createdAt ? new Date(t.createdAt).getTime() : NaN;
      return Number.isFinite(created) && now - created <= windowMs;
    }) || null
  );
}
