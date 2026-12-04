// Deterministic, reproducible demo dataset for "Alex", a fictional salaried professional in Bengaluru.
// Dates are generated relative to `today` (so the demo always looks current) using a seeded PRNG,
// so the same date always produces exactly the same dataset.

import { addDays, addMonths, startOfMonth, daysInMonth, toDate, toISO } from '../engine/dates.js';
import { occurrencesBetween, nextOccurrenceOnOrAfter } from '../engine/recurrence.js';
import { round2 } from '../engine/money.js';

export const DEMO_SEED = 20260411;
export const DEMO_OPENING_BALANCE = 48650;
export const DEMO_MONTHLY_SALARY = 65000;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dayOf = (monthStart, day) => {
  const d = toDate(monthStart);
  return toISO(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), Math.min(day, daysInMonth(d.getUTCFullYear(), d.getUTCMonth())))));
};

const RECURRING = [
  { key: 'rent', name: 'Flat rent · Koramangala', amount: 18000, frequency: 'monthly', day: 5, category: 'Rent', notes: '2BHK shared flat, paid to landlord via bank transfer' },
  { key: 'family', name: 'Family support transfer', amount: 7000, frequency: 'monthly', day: 2, category: 'Family', notes: 'Monthly transfer to parents' },
  { key: 'gym', name: 'Cult.fit membership', amount: 1499, frequency: 'monthly', day: 3, category: 'Subscriptions' },
  { key: 'netflix', name: 'Netflix', amount: 649, frequency: 'monthly', day: 12, category: 'Subscriptions', history: [499, 499, 649] },
  { key: 'spotify', name: 'Spotify Premium', amount: 119, frequency: 'monthly', day: 18, category: 'Subscriptions' },
  { key: 'ytp', name: 'YouTube Premium', amount: 149, frequency: 'monthly', day: 8, category: 'Subscriptions' },
  { key: 'ytm', name: 'YouTube Music', amount: 119, frequency: 'monthly', day: 22, category: 'Subscriptions', notes: 'Signed up separately before getting YouTube Premium' },
  { key: 'icloud', name: 'iCloud+ 200GB', amount: 219, frequency: 'monthly', day: 26, category: 'Subscriptions' },
  { key: 'mobile', name: 'Airtel postpaid', amount: 449, frequency: 'monthly', day: 20, category: 'Utilities' },
  { key: 'fiber', name: 'JioFiber broadband', amount: 2097, frequency: 'quarterly', day: 15, category: 'Utilities', notes: '100 Mbps plan, billed quarterly' },
  { key: 'laundry', name: 'Laundry pickup service', amount: 280, frequency: 'weekly', day: 6, category: 'Other' },
  { key: 'prime', name: 'Amazon Prime', amount: 1499, frequency: 'yearly', yearlyOffsetDays: 41, category: 'Subscriptions' },
];

const VARIABLE = [
  { category: 'Food', perMonth: [6, 8], range: [180, 720], merchants: ['Swiggy', 'Zomato', 'Third Wave Coffee', 'Meghana Foods', 'Domino’s Pizza', 'Chai Point', 'Truffles'] },
  { category: 'Groceries', perMonth: [4, 5], range: [850, 2600], merchants: ['BigBasket', 'Blinkit', 'DMart', 'Zepto'] },
  { category: 'Transport', perMonth: [5, 7], range: [90, 520], merchants: ['Uber', 'Ola', 'Namma Metro recharge', 'Rapido', 'Indian Oil petrol'] },
  { category: 'Shopping', perMonth: [1, 2], range: [999, 3900], merchants: ['Myntra', 'Amazon', 'Decathlon', 'Nykaa', 'Flipkart'] },
  { category: 'Entertainment', perMonth: [1, 2], range: [380, 1150], merchants: ['PVR Cinemas', 'BookMyShow', 'Smaaash'] },
];

const ONE_OFF = [
  { monthOffset: -3, day: 14, type: 'income', category: 'Freelance', merchant: 'Freelance · landing page project', amount: 12000, notes: 'Client paid via UPI' },
  { monthOffset: -3, day: 23, type: 'expense', category: 'Healthcare', merchant: 'Apollo Pharmacy', amount: 640 },
  { monthOffset: -2, day: 11, type: 'expense', category: 'Education', merchant: 'Udemy · System Design course', amount: 499 },
  { monthOffset: -2, day: 19, type: 'expense', category: 'Travel', merchant: 'Goibibo · Goa flights', amount: 9850, notes: 'Long weekend trip' },
  { monthOffset: -2, day: 21, type: 'expense', category: 'Travel', merchant: 'Airbnb · Goa stay', amount: 6400 },
  { monthOffset: -1, day: 9, type: 'expense', category: 'Shopping', merchant: 'Croma · Noise-cancelling headphones', amount: 8990, notes: 'Diwali sale' },
  { monthOffset: -1, day: 16, type: 'expense', category: 'Shopping', merchant: 'Diwali gifts · Lifestyle', amount: 4200 },
  { monthOffset: -1, day: 25, type: 'expense', category: 'Healthcare', merchant: 'Practo · doctor consultation', amount: 700 },
  { monthOffset: -1, day: 27, type: 'income', category: 'Other income', merchant: 'Credit card cashback', amount: 450 },
];

function pickInt(rng, [min, max]) {
  return min + Math.floor(rng() * (max - min + 1));
}
function pickAmount(rng, [min, max]) {
  const raw = min + rng() * (max - min);
  return raw > 1000 ? Math.round(raw / 10) * 10 : Math.round(raw);
}

/**
 * Generates the full demo state.
 * @param {string} today YYYY-MM-DD
 */
export function generateDemoData(today) {
  const rng = mulberry32(DEMO_SEED);
  const historyStart = addMonths(startOfMonth(today), -4);
  const yesterday = addDays(today, -1);
  const transactions = [];
  let n = 0;
  const tx = (t) => {
    n += 1;
    transactions.push({ id: `demo-tx-${String(n).padStart(3, '0')}`, accountId: 'demo-account', notes: '', description: '', createdAt: `${t.date}T09:00:00.000Z`, ...t, amount: round2(t.amount) });
  };

  // Salary & EMI (financial events with history)
  const salaryAnchor = historyStart;
  for (const date of occurrencesBetween(salaryAnchor, 'monthly', historyStart, yesterday)) {
    tx({ date, type: 'income', category: 'Salary', merchant: 'Salary · Northwind Technologies', amount: DEMO_MONTHLY_SALARY, notes: 'Monthly salary credit' });
  }
  const emiAnchor = dayOf(historyStart, 7);
  const emiEnd = addMonths(emiAnchor, 8);
  for (const date of occurrencesBetween(emiAnchor, 'monthly', historyStart, yesterday, { endDate: emiEnd })) {
    tx({ date, type: 'expense', category: 'EMI', merchant: 'Phone EMI · Bajaj Finserv', amount: 2450, notes: 'No-cost EMI, 9 instalments' });
  }
  const elecAnchor = dayOf(historyStart, 10);
  for (const date of occurrencesBetween(elecAnchor, 'monthly', historyStart, yesterday)) {
    tx({ date, type: 'expense', category: 'Utilities', merchant: 'BESCOM electricity bill', amount: pickAmount(rng, [1180, 1720]) });
  }

  // Recurring payments: history + schedule
  const recurring = RECURRING.map((r, idx) => {
    const anchor = r.frequency === 'yearly' ? addMonths(addDays(today, r.yearlyOffsetDays), -12) : r.frequency === 'weekly' ? dayOf(historyStart, r.day) : dayOf(historyStart, r.day);
    const past = occurrencesBetween(anchor, r.frequency, historyStart, yesterday);
    past.forEach((date, i) => {
      const amount = r.history ? r.history[Math.min(i, r.history.length - 1)] : r.amount;
      tx({ date, type: 'expense', category: r.category, merchant: r.name, amount });
    });
    return {
      id: `demo-rec-${r.key}`,
      name: r.name,
      amount: r.amount,
      frequency: r.frequency,
      nextBillingDate: nextOccurrenceOnOrAfter(anchor, r.frequency, today),
      category: r.category,
      status: 'active',
      notes: r.notes || '',
      createdAt: `${historyStart}T08:00:00.000Z`,
      order: idx,
    };
  });

  // Variable everyday spending
  for (let m = 0; m <= 4; m++) {
    const monthStart = addMonths(historyStart, m);
    const isCurrent = m === 4;
    for (const v of VARIABLE) {
      let count = pickInt(rng, v.perMonth);
      if (isCurrent) count = Math.max(1, Math.round((count * Math.max(0, Number(today.slice(8)) - 1)) / 30));
      for (let i = 0; i < count; i++) {
        const day = 1 + Math.floor(rng() * 28);
        const date = dayOf(monthStart, day);
        const merchant = v.merchants[Math.floor(rng() * v.merchants.length)];
        const amount = pickAmount(rng, v.range);
        if (date > yesterday) continue;
        tx({ date, type: 'expense', category: v.category, merchant, amount });
      }
    }
  }
  for (const o of ONE_OFF) {
    const date = dayOf(addMonths(startOfMonth(today), o.monthOffset), o.day);
    if (date >= historyStart && date <= yesterday) tx({ date, type: o.type, category: o.category, merchant: o.merchant, amount: o.amount, notes: o.notes || '' });
  }

  // Savings goals and their recorded contributions (transfers into savings)
  const goals = [
    { id: 'demo-goal-emergency', name: 'Emergency fund', goalType: 'emergency_fund', targetAmount: 150000, targetDate: addMonths(today, 12), initialAmount: 40000, plan: { amount: 6000, day: 2 }, notes: 'Six months of essential expenses, kept in a separate savings account' },
    { id: 'demo-goal-ladakh', name: 'Ladakh road trip', goalType: 'travel', targetAmount: 45000, targetDate: addMonths(today, 5), initialAmount: 0, plan: { amount: 7500, day: 20 }, notes: 'Bike rental, stays and flights for June' },
    { id: 'demo-goal-macbook', name: 'MacBook for freelancing', goalType: 'purchase', targetAmount: 140000, targetDate: addMonths(today, 10), initialAmount: 0, plan: null, notes: '' },
  ].map((g) => ({ ...g, status: 'active', createdAt: `${historyStart}T08:00:00.000Z` }));
  for (const date of occurrencesBetween(dayOf(historyStart, 2), 'monthly', historyStart, yesterday)) {
    tx({ date, type: 'expense', category: 'Savings', merchant: 'Goal · Emergency fund', amount: 6000, goalId: 'demo-goal-emergency', notes: 'Monthly transfer to savings account' });
  }
  [[-3, 20, 4000], [-2, 18, 5000], [-1, 19, 6000]].forEach(([mo, day, amount]) => {
    const date = dayOf(addMonths(startOfMonth(today), mo), day);
    if (date >= historyStart && date <= yesterday) tx({ date, type: 'expense', category: 'Savings', merchant: 'Goal · Ladakh road trip', amount, goalId: 'demo-goal-ladakh' });
  });

  transactions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1));

  const events = [
    { id: 'demo-evt-salary', title: 'Salary · Northwind Technologies', amount: DEMO_MONTHLY_SALARY, eventType: 'income', date: salaryAnchor, recurrence: 'monthly', status: 'scheduled', category: 'Salary', notes: 'Credited on the 1st' },
    { id: 'demo-evt-emi', title: 'Phone EMI · Bajaj Finserv', amount: 2450, eventType: 'emi', date: emiAnchor, recurrence: 'monthly', endDate: emiEnd, status: 'scheduled', category: 'EMI', notes: '9 no-cost instalments' },
    { id: 'demo-evt-electricity', title: 'BESCOM electricity bill', amount: 1500, eventType: 'bill', date: elecAnchor, recurrence: 'monthly', status: 'scheduled', category: 'Utilities', notes: 'Estimated, varies with usage' },
    { id: 'demo-evt-freelance', title: 'Freelance invoice · Brightline Studio', amount: 15000, eventType: 'income', date: addDays(today, 12), recurrence: 'none', status: 'scheduled', category: 'Freelance', notes: 'Expected on invoice due date' },
    { id: 'demo-evt-insurance', title: 'Health insurance premium', amount: 12400, eventType: 'bill', date: addDays(today, 19), recurrence: 'none', status: 'scheduled', category: 'Healthcare', notes: 'Annual family floater renewal' },
    { id: 'demo-evt-wedding', title: 'Cousin’s wedding · travel & gift', amount: 8500, eventType: 'expense', date: addDays(today, 24), recurrence: 'none', status: 'scheduled', category: 'Travel' },
  ].map((e) => ({ ...e, createdAt: `${historyStart}T08:00:00.000Z` }));

  const scenarios = [
    { id: 'demo-scn-phone', name: 'New phone', scenarioType: 'purchase', amount: 25000, startDate: addDays(today, 7), frequency: 'none', duration: 0, createdAt: `${today}T08:00:00.000Z` },
    { id: 'demo-scn-save', name: 'Save ₹5,000 every month', scenarioType: 'savings', amount: 5000, startDate: addDays(today, 3), frequency: 'monthly', duration: 0, createdAt: `${today}T08:00:00.000Z` },
    { id: 'demo-scn-laptop', name: 'Laptop on EMI', scenarioType: 'emi', amount: 5200, startDate: addDays(today, 10), frequency: 'monthly', duration: 12, createdAt: `${today}T08:00:00.000Z` },
  ];

  return {
    mode: 'demo',
    generatedFor: today,
    profile: { name: 'Alex Mehra', email: 'alex@demo.finaura.app', city: 'Bengaluru', occupation: 'Product designer', currency: 'INR' },
    account: { id: 'demo-account', accountName: 'Primary savings account', accountType: 'savings', openingBalance: DEMO_OPENING_BALANCE, openingDate: historyStart },
    transactions,
    recurring,
    events,
    scenarios,
    goals,
    settings: { lowBalanceThreshold: 5000, currency: 'INR' },
  };
}
