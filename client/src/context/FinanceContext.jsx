import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { generateDemoData } from '@shared/seed/demo.js';
import { buildOverview, buildCashflow, buildHealth, buildRecurring, buildSimulation } from '@shared/engine/dashboard.js';
import { groundQuestion } from '@shared/engine/assistant.js';
import { findRecentDuplicate } from '@shared/engine/duplicates.js';
import { todayISO } from '@shared/engine/dates.js';
import { api, unwrap } from '@/lib/api';
import { uid } from '@/lib/utils';
import { useAuth } from './AuthContext';

const FinanceContext = createContext(null);
export const useFinance = () => useContext(FinanceContext);

const DEMO_KEY = 'finaura-demo-state-v1';
const today = () => todayISO('Asia/Kolkata');

function loadDemoState() {
  const t = today();
  try {
    const saved = JSON.parse(sessionStorage.getItem(DEMO_KEY) || 'null');
    if (saved?.generatedFor === t) return { state: saved, modified: true };
  } catch {
    /* ignore corrupt state */
  }
  return { state: generateDemoData(t), modified: false };
}

/**
 * DEMO MODE — the dataset is generated deterministically in the browser and every change stays
 * in this tab's session storage. Nothing is ever written to the server. All figures come from the
 * same shared engine the API uses.
 */
export function DemoFinanceProvider({ children }) {
  const initial = useRef(null);
  if (!initial.current) initial.current = loadDemoState();
  const [state, setState] = useState(initial.current.state);
  const [modified, setModified] = useState(initial.current.modified);

  const commit = useCallback((updater) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      sessionStorage.setItem(DEMO_KEY, JSON.stringify(next));
      return next;
    });
    setModified(true);
  }, []);

  const collection = useCallback(
    (key, prefix) => ({
      add: async (data) => {
        const item = { ...data, id: uid(prefix), createdAt: new Date().toISOString() };
        commit((s) => ({ ...s, [key]: [item, ...s[key]] }));
        return item;
      },
      update: async (id, data) => {
        let updated;
        commit((s) => ({ ...s, [key]: s[key].map((x) => (x.id === id ? (updated = { ...x, ...data }) : x)) }));
        return updated;
      },
      remove: async (id) => commit((s) => ({ ...s, [key]: s[key].filter((x) => x.id !== id) })),
    }),
    [commit],
  );

  const value = useMemo(() => {
    const tx = collection('transactions', 'demo-tx');
    const rec = collection('recurring', 'demo-rec');
    const evt = collection('events', 'demo-evt');
    const scn = collection('scenarios', 'demo-scn');
    const t = today();
    return {
      mode: 'demo',
      basePath: '/demo',
      ready: true,
      error: null,
      today: t,
      state,
      modified,
      sync: true,
      getOverview: async (opts) => buildOverview(state, t, opts),
      getCashflow: async (opts) => buildCashflow(state, t, { ...opts, lowBalanceThreshold: state.settings?.lowBalanceThreshold }),
      getHealth: async () => buildHealth(state, t),
      getRecurringSummary: async () => buildRecurring(state, t),
      simulate: async (scenarios, opts) => buildSimulation(state, t, scenarios, opts),
      ask: async (question, history) => {
        try {
          const rest = state;
          return await unwrap(api.post('/demo/ai/ask', { question, history, state: { account: { openingBalance: rest.account.openingBalance }, transactions: rest.transactions, recurring: rest.recurring, events: rest.events, settings: rest.settings } }));
        } catch (e) {
          if (e.code === 'RATE_LIMITED') throw e;
          const g = groundQuestion(state, t, question);
          return { intent: g.intent, title: g.title, facts: g.facts, answer: g.fallback, source: 'engine', notice: 'The FinAura server is unreachable, so this answer was computed in your browser by the same engine.' };
        }
      },
      addTransaction: async (data) => {
        const dup = findRecentDuplicate(data, state.transactions);
        if (dup) {
          const e = new Error('This looks like a duplicate of a transaction you just added.');
          e.code = 'CONFLICT';
          throw e;
        }
        return tx.add(data);
      },
      updateTransaction: tx.update,
      deleteTransaction: tx.remove,
      addRecurring: rec.add,
      updateRecurring: rec.update,
      deleteRecurring: rec.remove,
      addEvent: evt.add,
      updateEvent: evt.update,
      deleteEvent: evt.remove,
      addScenario: scn.add,
      updateScenario: scn.update,
      deleteScenario: scn.remove,
      updateAccount: async (data) => commit((s) => ({ ...s, account: { ...s.account, ...data } })),
      updateSettings: async (data) => commit((s) => ({ ...s, settings: { ...s.settings, ...data } })),
      resetDemo: async () => {
        sessionStorage.removeItem(DEMO_KEY);
        setState(generateDemoData(today()));
        setModified(false);
      },
      deleteAllData: async () => commit((s) => ({ ...s, transactions: [], recurring: [], events: [], scenarios: [], account: { ...s.account, openingBalance: 0 } })),
    };
  }, [state, modified, collection, commit]);

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

/**
 * PERSONAL MODE — every record lives in MongoDB, scoped server-side to the verified Firebase UID.
 * Computed views are produced by the API (same shared engine).
 */
export function ApiFinanceProvider({ children }) {
  const { user, setProfile } = useAuth();
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const s = await unwrap(api.get('/users/me/state'));
      setState(s);
      setError(null);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo(() => {
    const mut = (fn) => async (...args) => {
      const r = await fn(...args);
      await refresh();
      return r;
    };
    const crud = (path) => ({
      add: mut((data) => unwrap(api.post(path, data))),
      update: mut((id, data) => unwrap(api.patch(`${path}/${id}`, data))),
      remove: mut((id) => unwrap(api.delete(`${path}/${id}`))),
    });
    const tx = crud('/transactions');
    const rec = crud('/recurring');
    const evt = crud('/financial-events');
    const scn = crud('/scenarios');
    const strip = (s) => s.map(({ id, name, scenarioType, amount, startDate, frequency, duration, targetId }) => ({ id, name, scenarioType, amount, startDate, frequency, duration, targetId: targetId || undefined }));
    return {
      mode: 'personal',
      basePath: '/app',
      ready: Boolean(state),
      error,
      today: today(),
      state: state || { profile: {}, account: { openingBalance: 0 }, transactions: [], recurring: [], events: [], scenarios: [], settings: {} },
      version,
      refresh,
      getOverview: ({ preset, custom } = {}) => unwrap(api.get('/analytics/overview', { params: { preset, from: custom?.from, to: custom?.to } })),
      getCashflow: ({ horizonDays = 30, includeDiscretionary = true } = {}) => unwrap(api.get('/cashflow', { params: { horizon: horizonDays, includeDiscretionary } })),
      getHealth: () => unwrap(api.get('/financial-health')),
      getRecurringSummary: () => unwrap(api.get('/recurring/summary')),
      simulate: (scenarios, opts = {}) => unwrap(api.post('/scenarios/simulate', { scenarios: strip(scenarios), horizonDays: opts.horizonDays, includeDiscretionary: opts.includeDiscretionary })),
      ask: (question, history) => unwrap(api.post('/ai/ask', { question, history })),
      addTransaction: mut((data) => unwrap(api.post('/transactions', { ...data, clientRequestId: data.clientRequestId || uid('req') }))),
      updateTransaction: tx.update,
      deleteTransaction: tx.remove,
      addRecurring: rec.add,
      updateRecurring: rec.update,
      deleteRecurring: rec.remove,
      addEvent: evt.add,
      updateEvent: evt.update,
      deleteEvent: evt.remove,
      addScenario: scn.add,
      updateScenario: scn.update,
      deleteScenario: scn.remove,
      updateAccount: mut((data) => unwrap(api.patch(`/accounts/${state.account.id}`, data))),
      updateSettings: mut(async (data) => {
        const u = await unwrap(api.patch('/users/me', data));
        setProfile(u);
        return u;
      }),
      deleteAllData: mut(() => unwrap(api.delete('/users/me/data'))),
      importSample: mut(() => unwrap(api.post('/users/me/sample-data'))),
      deleteAccount: () => unwrap(api.delete('/users/me')),
      user,
    };
  }, [state, error, version, refresh, setProfile, user]);

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}
