import { z } from 'zod';
import { ALL_CATEGORIES, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../../../shared/engine/categories.js';
import { isISODate } from '../../../shared/engine/dates.js';
import { FREQUENCIES, RECURRENCES } from '../../../shared/engine/recurrence.js';
import { SCENARIO_TYPES } from '../../../shared/engine/simulation.js';
import { GOAL_TYPES } from '../../../shared/engine/goals.js';

export const isoDate = z.string().refine(isISODate, 'Must be a valid date (YYYY-MM-DD)');
const amount = z.coerce.number().positive('Amount must be greater than zero').max(1e10, 'Amount is too large').transform((n) => Math.round(n * 100) / 100);
const text = (max) => z.string().trim().max(max);

const transactionBase = z.object({
  type: z.enum(['income', 'expense']),
  amount,
  category: z.enum(ALL_CATEGORIES),
  merchant: text(120).min(1, 'Merchant or description is required'),
  description: text(280).optional().default(''),
  date: isoDate,
  notes: text(1000).optional().default(''),
  accountId: z.string().max(64).optional(),
  goalId: z.string().max(64).nullable().optional(),
});

const categoryMatchesType = (v) => !v.type || !v.category || (v.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).includes(v.category);
const catMessage = { message: 'Category does not match the transaction type', path: ['category'] };

export const transactionCreate = transactionBase
  .extend({ clientRequestId: z.string().min(8).max(64).optional() })
  .strict()
  .refine(categoryMatchesType, catMessage);
export const transactionUpdate = transactionBase.partial().strict().refine(categoryMatchesType, catMessage);

export const transactionQuery = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  type: z.enum(['income', 'expense']).optional(),
  category: z.enum(ALL_CATEGORIES).optional(),
  q: text(100).optional(),
  sort: z.enum(['date', 'amount']).optional().default('date'),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(500).optional().default(50),
});

export const recurringCreate = z
  .object({
    name: text(80).min(1, 'Name is required'),
    amount,
    frequency: z.enum(FREQUENCIES),
    nextBillingDate: isoDate,
    endDate: isoDate.optional().nullable(),
    category: z.enum(EXPENSE_CATEGORIES).optional().default('Subscriptions'),
    status: z.enum(['active', 'paused', 'cancelled']).optional().default('active'),
    notes: text(1000).optional().default(''),
  })
  .strict();
export const recurringUpdate = recurringCreate.partial().strict();

export const eventCreate = z
  .object({
    title: text(100).min(1, 'Title is required'),
    amount,
    eventType: z.enum(['income', 'expense', 'bill', 'emi']),
    date: isoDate,
    recurrence: z.enum(RECURRENCES).optional().default('none'),
    endDate: isoDate.optional().nullable(),
    category: z.enum([...ALL_CATEGORIES, 'Bills', 'Income']).optional(),
    status: z.enum(['scheduled', 'completed', 'cancelled']).optional().default('scheduled'),
    notes: text(1000).optional().default(''),
  })
  .strict();
export const eventUpdate = eventCreate.partial().strict();

export const scenarioCreate = z
  .object({
    name: text(80).min(1, 'Name is required'),
    scenarioType: z.enum(Object.keys(SCENARIO_TYPES)),
    amount: z.coerce.number().min(0).max(1e10).optional().default(0),
    startDate: isoDate,
    frequency: z.enum(['none', 'weekly', 'monthly', 'quarterly', 'yearly']).optional().default('none'),
    duration: z.coerce.number().int().min(0).max(360).optional().default(0),
    targetId: z.string().max(64).optional().nullable(),
    active: z.boolean().optional().default(true),
  })
  .strict()
  .refine((s) => s.scenarioType === 'cancel_recurring' || s.amount > 0, { message: 'Amount must be greater than zero', path: ['amount'] })
  .refine((s) => s.scenarioType !== 'cancel_recurring' || !!s.targetId, { message: 'Choose the recurring payment to cancel', path: ['targetId'] });
export const scenarioUpdate = z
  .object({
    name: text(80).min(1),
    scenarioType: z.enum(Object.keys(SCENARIO_TYPES)),
    amount: z.coerce.number().min(0).max(1e10),
    startDate: isoDate,
    frequency: z.enum(['none', 'weekly', 'monthly', 'quarterly', 'yearly']),
    duration: z.coerce.number().int().min(0).max(360),
    targetId: z.string().max(64).nullable(),
    active: z.boolean(),
  })
  .partial()
  .strict();

const inlineScenario = z.object({
  id: z.string().max(64).optional(),
  name: text(80).optional().default('Scenario'),
  scenarioType: z.enum(Object.keys(SCENARIO_TYPES)),
  amount: z.coerce.number().min(0).max(1e10).optional().default(0),
  startDate: isoDate,
  frequency: z.enum(['none', 'weekly', 'monthly', 'quarterly', 'yearly']).optional().default('none'),
  duration: z.coerce.number().int().min(0).max(360).optional().default(0),
  targetId: z.string().max(64).optional().nullable(),
});

export const simulateBody = z
  .object({
    scenarioIds: z.array(z.string().max(64)).max(20).optional(),
    scenarios: z.array(inlineScenario).max(20).optional(),
    horizonDays: z.coerce.number().int().min(7).max(365).optional().default(90),
    includeDiscretionary: z.boolean().optional().default(true),
  })
  .strict();

export const overviewQuery = z.object({
  preset: z.enum(['this_month', 'last_month', 'last_3_months', 'custom']).optional().default('last_3_months'),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

export const cashflowQuery = z.object({
  horizon: z.coerce.number().int().min(7).max(180).optional().default(30),
  includeDiscretionary: z
    .enum(['true', 'false'])
    .optional()
    .default('true')
    .transform((v) => v === 'true'),
});

export const accountUpdate = z
  .object({
    accountName: text(80).min(1),
    accountType: z.enum(['savings', 'current', 'cash', 'wallet', 'other']),
    openingBalance: z.coerce.number().min(-1e10).max(1e10),
    openingDate: isoDate.nullable(),
  })
  .partial()
  .strict();

export const userUpdate = z
  .object({
    name: text(120).min(1),
    currency: z.enum(['INR']),
    theme: z.enum(['dark', 'light', 'system']),
    lowBalanceThreshold: z.coerce.number().min(0).max(1e8),
  })
  .partial()
  .strict();

const goalPlan = z
  .object({ amount: z.coerce.number().min(0).max(1e10), day: z.coerce.number().int().min(1).max(28).optional().default(1) })
  .nullable();

export const goalCreate = z
  .object({
    name: text(80).min(1, 'Name your goal'),
    goalType: z.enum(Object.keys(GOAL_TYPES)).optional().default('other'),
    targetAmount: amount,
    targetDate: isoDate.nullable().optional(),
    initialAmount: z.coerce.number().min(0).max(1e10).optional().default(0),
    plan: goalPlan.optional(),
    status: z.enum(['active', 'archived']).optional().default('active'),
    notes: text(1000).optional().default(''),
  })
  .strict()
  .refine((g) => (g.initialAmount || 0) <= g.targetAmount * 10, { message: 'Already-saved amount looks too large', path: ['initialAmount'] });

export const goalUpdate = z
  .object({
    name: text(80).min(1),
    goalType: z.enum(Object.keys(GOAL_TYPES)),
    targetAmount: amount,
    targetDate: isoDate.nullable(),
    initialAmount: z.coerce.number().min(0).max(1e10),
    plan: goalPlan,
    status: z.enum(['active', 'archived']),
    notes: text(1000),
  })
  .partial()
  .strict();

export const contributionCreate = z
  .object({
    amount,
    date: isoDate,
    notes: text(1000).optional().default(''),
    clientRequestId: z.string().min(8).max(64).optional(),
  })
  .strict();

export const askBody = z
  .object({
    question: text(500).min(2, 'Ask a question'),
    history: z
      .array(z.object({ role: z.enum(['user', 'assistant']), content: text(2000) }))
      .max(10)
      .optional()
      .default([]),
  })
  .strict();

// Demo state sent by the browser (its own temporary, client-side copy of the demo dataset).
const demoTx = z.object({ id: z.string().max(64), type: z.enum(['income', 'expense']), amount: z.number().positive().max(1e10), category: z.enum(ALL_CATEGORIES), merchant: text(120), date: isoDate, description: text(280).optional(), notes: text(1000).optional(), createdAt: z.string().max(40).optional(), accountId: z.string().max(64).optional() });
const demoRec = z.object({ id: z.string().max(64), name: text(80), amount: z.number().positive().max(1e10), frequency: z.enum(FREQUENCIES), nextBillingDate: isoDate, endDate: isoDate.optional().nullable(), category: z.enum(EXPENSE_CATEGORIES), status: z.enum(['active', 'paused', 'cancelled']).optional() });
const demoEvt = z.object({ id: z.string().max(64), title: text(100), amount: z.number().positive().max(1e10), eventType: z.enum(['income', 'expense', 'bill', 'emi']), date: isoDate, recurrence: z.enum(RECURRENCES).optional(), endDate: isoDate.optional().nullable(), status: z.enum(['scheduled', 'completed', 'cancelled']).optional(), category: z.string().max(40).optional() });

export const demoAskBody = z.object({
  question: text(500).min(2, 'Ask a question'),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: text(2000) })).max(10).optional().default([]),
  state: z
    .object({
      account: z.object({ openingBalance: z.number().min(-1e10).max(1e10) }),
      transactions: z.array(demoTx.passthrough()).max(1500),
      recurring: z.array(demoRec.passthrough()).max(200),
      events: z.array(demoEvt.passthrough()).max(200),
      goals: z.array(z.object({ id: z.string().max(64), name: text(80), targetAmount: z.number().positive().max(1e10), targetDate: isoDate.nullable().optional(), initialAmount: z.number().min(0).max(1e10).optional(), goalType: z.string().max(40).optional(), status: z.enum(['active', 'archived']).optional(), plan: z.object({ amount: z.number().min(0).max(1e10), day: z.number().int().min(1).max(28).optional() }).nullable().optional() }).passthrough()).max(50).optional(),
      settings: z.object({ lowBalanceThreshold: z.number().min(0).max(1e8).optional() }).passthrough().optional(),
    })
    .optional(),
});
