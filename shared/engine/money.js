// Currency helpers. Amounts are stored in rupees and rounded to paise.

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const sum = (arr, pick = (x) => x) => round2(arr.reduce((acc, x) => acc + Number(pick(x) || 0), 0));

const fmtCache = new Map();
function getFormatter(decimals) {
  if (!fmtCache.has(decimals)) {
    fmtCache.set(
      decimals,
      new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }),
    );
  }
  return fmtCache.get(decimals);
}

/**
 * Formats a number as Indian Rupees using the Indian digit grouping (₹1,23,456).
 * compact: ₹1.2L / ₹3.4Cr / ₹45.6K
 */
export function formatINR(value, { decimals = 0, compact = false, sign = false } = {}) {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  let body;
  if (compact && abs >= 1000) {
    if (abs >= 1e7) body = `₹${trim(abs / 1e7)}Cr`;
    else if (abs >= 1e5) body = `₹${trim(abs / 1e5)}L`;
    else body = `₹${trim(abs / 1e3)}K`;
  } else {
    body = getFormatter(decimals).format(abs);
  }
  const prefix = n < 0 ? '−' : sign && n > 0 ? '+' : '';
  return prefix + body;
}

function trim(n) {
  return n >= 100 ? n.toFixed(0) : n.toFixed(1).replace(/\.0$/, '');
}

export function formatPct(value, decimals = 0) {
  if (!Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(decimals)}%`;
}
