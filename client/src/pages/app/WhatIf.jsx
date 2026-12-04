import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertOctagon, AlertTriangle, ArrowRight, Check, FlaskConical, Laptop, Pencil, PiggyBank, Plane, Plus, Receipt, RotateCcw, Save, Scissors, ShieldCheck, Smartphone, Trash2, TrendingDown, TrendingUp, Tv, Wallet, X } from 'lucide-react';
import { Line, LineChart } from 'recharts';
import { SCENARIO_TYPES } from '@shared/engine/simulation.js';
import { addDays } from '@shared/engine/dates.js';
import { useFinance } from '@/context/FinanceContext';
import { useAsync } from '@/hooks/useAsync';
import { useDebounced } from '@/hooks/useDebounced';
import { formatDate, formatINR } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge, Segmented, Skeleton, Slider, Switch } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { ErrorState, InfoHint, PageHeader } from '@/components/common';
import { ScenarioChart } from '@/components/charts/Charts';
import { AmountInput } from '@/components/forms/FormKit';

const TYPE_ICON = { purchase: Smartphone, vacation: Plane, subscription: Tv, savings: PiggyBank, emi: Receipt, expense_increase: TrendingDown, income_change: TrendingUp, cancel_recurring: Scissors };
const RECURRING_TYPES = new Set(['subscription', 'savings', 'emi', 'expense_increase', 'income_change']);
const SLIDER_MAX = { purchase: 200000, vacation: 200000, subscription: 5000, savings: 30000, emi: 25000, expense_increase: 20000, income_change: 50000 };
const PER = { weekly: 'wk', monthly: 'mo', quarterly: 'qtr', yearly: 'yr' };

const PRESETS = [
  { name: 'Buy a ₹25,000 phone', scenarioType: 'purchase', amount: 25000, icon: Smartphone },
  { name: 'Buy a ₹60,000 laptop', scenarioType: 'purchase', amount: 60000, icon: Laptop },
  { name: 'Weekend trip to Goa', scenarioType: 'vacation', amount: 35000, icon: Plane },
  { name: 'New OTT subscription', scenarioType: 'subscription', amount: 499, frequency: 'monthly', icon: Tv },
  { name: 'Save ₹3,000 every month', scenarioType: 'savings', amount: 3000, frequency: 'monthly', icon: PiggyBank },
  { name: 'Bike EMI · 12 months', scenarioType: 'emi', amount: 4800, frequency: 'monthly', duration: 12, icon: Receipt },
  { name: 'Spend ₹2,000 more a month', scenarioType: 'expense_increase', amount: 2000, frequency: 'monthly', icon: TrendingDown },
  { name: 'Cancel a subscription', scenarioType: 'cancel_recurring', icon: Scissors },
];

function newDraft(today, preset = {}, recurring = []) {
  const type = preset.scenarioType || 'purchase';
  const d = {
    name: preset.name || 'New decision',
    scenarioType: type,
    amount: preset.amount ?? 10000,
    startDate: preset.startDate || addDays(today, 3),
    frequency: RECURRING_TYPES.has(type) ? preset.frequency || 'monthly' : 'none',
    duration: preset.duration ?? (type === 'emi' ? 12 : 0),
    targetId: null,
  };
  if (type === 'cancel_recurring') {
    const active = recurring.filter((r) => (r.status || 'active') === 'active');
    const target =
      active.find((r) => r.id === preset.targetId) ||
      [...active].filter((r) => r.category === 'Subscriptions').sort((a, b) => b.amount - a.amount)[0] ||
      active[0];
    d.targetId = target?.id || null;
    d.name = target ? `Cancel ${target.name}` : 'Cancel a recurring payment';
    d.amount = 0;
    d.frequency = 'none';
    d.startDate = preset.startDate || today;
  }
  return d;
}

function Metric({ label, value, sub, tone, hint }) {
  return (
    <div className="rounded-xl border border-border bg-background-2/60 p-3.5">
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        {label} {hint && <InfoHint>{hint}</InfoHint>}
      </div>
      <div className={cn('mt-1 font-figure text-lg font-semibold', tone === 'negative' && 'text-negative', tone === 'positive' && 'text-positive', tone === 'warning' && 'text-warning')}>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-subtle-foreground">{sub}</div>}
    </div>
  );
}

function DecisionBuilder({ draft, setDraft, recurring, onSave, onDiscard, saving, editingId }) {
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v?.target ? v.target.value : v }));
  const isRecurring = RECURRING_TYPES.has(draft.scenarioType);
  const isCancel = draft.scenarioType === 'cancel_recurring';
  const max = Math.max(SLIDER_MAX[draft.scenarioType] || 100000, Number(draft.amount) || 0);
  const active = recurring.filter((r) => (r.status || 'active') === 'active');
  return (
    <div className="grid gap-4">
      <Field label="Decision name">
        <Input value={draft.name} onChange={set('name')} maxLength={80} aria-label="Decision name" />
      </Field>
      <Field label="Type of decision">
        <Select
          value={draft.scenarioType}
          onValueChange={(t) =>
            setDraft((d) => {
              const next = newDraft(d.startDate, { scenarioType: t, amount: d.amount || 5000, startDate: d.startDate }, recurring);
              return t === 'cancel_recurring' ? next : { ...next, name: d.name };
            })
          }
          options={Object.entries(SCENARIO_TYPES).map(([value, m]) => ({ value, label: m.label }))}
          aria-label="Decision type"
        />
      </Field>
      {isCancel ? (
        <Field label="Recurring payment to cancel" hint="Its future charges are removed from the simulation.">
          {active.length ? (
            <Select
              value={draft.targetId || ''}
              onValueChange={(id) => {
                const r = active.find((x) => x.id === id);
                setDraft((d) => ({ ...d, targetId: id, name: `Cancel ${r?.name}` }));
              }}
              options={active.map((r) => ({ value: r.id, label: `${r.name} · ${formatINR(r.amount)}/${PER[r.frequency]}` }))}
              aria-label="Recurring payment to cancel"
            />
          ) : (
            <p className="text-[13px] text-muted-foreground">You have no active recurring payments.</p>
          )}
        </Field>
      ) : (
        <Field label={draft.scenarioType === 'income_change' ? 'Extra income per period' : isRecurring ? 'Amount per period' : 'Amount'}>
          <div className="flex items-center gap-3">
            <Slider
              value={[Math.min(Number(draft.amount) || 0, max)]}
              min={0}
              max={max}
              step={max > 50000 ? 1000 : max > 5000 ? 100 : 10}
              onValueChange={([v]) => set('amount')(v)}
              aria-label="Amount slider"
            />
            <AmountInput value={draft.amount} onChange={(e) => set('amount')(e.target.value === '' ? '' : Number(e.target.value))} className="w-32" aria-label="Amount" />
          </div>
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label={isCancel ? 'Cancel from' : 'Start date'}>
          <Input type="date" value={draft.startDate} onChange={set('startDate')} aria-label="Start date" />
        </Field>
        {isRecurring && (
          <Field label="Frequency">
            <Select
              value={draft.frequency}
              onValueChange={set('frequency')}
              options={[
                { value: 'weekly', label: 'Weekly' },
                { value: 'monthly', label: 'Monthly' },
                { value: 'quarterly', label: 'Quarterly' },
                { value: 'yearly', label: 'Yearly' },
              ]}
              aria-label="Frequency"
            />
          </Field>
        )}
      </div>
      {(isRecurring || isCancel) && (
        <Field label="Duration" hint={Number(draft.duration) ? `Applies for ${draft.duration} months` : 'Ongoing — no end date'}>
          <Segmented
            value={Number(draft.duration) || 0}
            onChange={(v) => set('duration')(v)}
            options={[
              { value: 0, label: 'Ongoing' },
              { value: 3, label: '3 mo' },
              { value: 6, label: '6 mo' },
              { value: 12, label: '12 mo' },
              { value: 24, label: '24 mo' },
            ]}
          />
        </Field>
      )}
      <div className="flex gap-2 pt-1">
        <Button className="flex-1" onClick={onSave} loading={saving} disabled={isCancel ? !draft.targetId : !(Number(draft.amount) > 0)}>
          <Save /> {editingId ? 'Update scenario' : 'Save scenario'}
        </Button>
        <Button variant="ghost" onClick={onDiscard}>
          Discard
        </Button>
      </div>
    </div>
  );
}

function Sparkline({ values, positive }) {
  return (
    <LineChart width={88} height={28} data={values.map((v) => ({ v }))}>
      <Line type="monotone" dataKey="v" stroke={positive ? 'var(--chart-income)' : 'var(--chart-expense)'} strokeWidth={1.5} dot={false} isAnimationActive={false} />
    </LineChart>
  );
}

export default function WhatIf() {
  const fin = useFinance();
  const [params, setParams] = useSearchParams();
  const [horizon, setHorizon] = useState(90);
  const [includeDisc, setIncludeDisc] = useState(true);
  const [draft, setDraft] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const saved = fin.state.scenarios;

  // Pre-select the first saved scenario so the lab opens with a story to tell
  useEffect(() => {
    if (saved.length && selected.size === 0 && !params.get('cancel') && !params.get('save') && !draft) setSelected(new Set([saved[0].id]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved.length]);

  // Linked from Subscriptions → "Simulate cancelling it", or from Goals → "Simulate in What-If Lab"
  useEffect(() => {
    const cancel = params.get('cancel');
    const save = Number(params.get('save'));
    if (save > 0) {
      setDraft(newDraft(fin.today, { scenarioType: 'savings', amount: Math.round(save), frequency: 'monthly', name: (params.get('name') || 'Save every month').slice(0, 80) }, fin.state.recurring));
      setEditingId(null);
      setSelected(new Set());
      setParams({}, { replace: true });
      return;
    }
    if (cancel) {
      setDraft(newDraft(fin.today, { scenarioType: 'cancel_recurring', targetId: cancel }, fin.state.recurring));
      setEditingId(null);
      setSelected(new Set());
      setParams({}, { replace: true });
    }
  }, [params, fin.today, fin.state.recurring, setParams]);

  const activeScenarios = useMemo(() => {
    const list = saved.filter((s) => selected.has(s.id) && s.id !== editingId);
    const draftValid = draft && (draft.scenarioType === 'cancel_recurring' ? draft.targetId : Number(draft.amount) > 0);
    if (draftValid) list.push({ ...draft, id: editingId || 'draft', name: editingId ? draft.name : `${draft.name} (unsaved)`, amount: Number(draft.amount) || 0, duration: Number(draft.duration) || 0 });
    return list;
  }, [saved, selected, draft, editingId]);

  const key = JSON.stringify(activeScenarios);
  const debouncedKey = useDebounced(key, fin.mode === 'demo' ? 0 : 280);
  const { data: sim, error, loading } = useAsync(
    () => fin.simulate(JSON.parse(debouncedKey), { horizonDays: horizon, includeDiscretionary: includeDisc }),
    [fin.state, debouncedKey, horizon, includeDisc],
  );

  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const closeBuilder = () => {
    setDraft(null);
    setEditingId(null);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      name: draft.name?.trim() || 'Scenario',
      scenarioType: draft.scenarioType,
      amount: Number(draft.amount) || 0,
      startDate: draft.startDate,
      frequency: draft.frequency || 'none',
      duration: Number(draft.duration) || 0,
      targetId: draft.targetId || null,
    };
    try {
      if (editingId) {
        await fin.updateScenario(editingId, payload);
        setSelected((s) => new Set([...s, editingId]));
        toast.success('Scenario updated');
      } else {
        const created = await fin.addScenario(payload);
        if (created?.id) setSelected((s) => new Set([...s, created.id]));
        toast.success('Scenario saved');
      }
      closeBuilder();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    closeBuilder();
    setSelected(new Set());
  };

  const c = sim?.comparison;
  const hasScenario = activeScenarios.length > 0;
  const series = useMemo(() => (sim ? sim.series.filter((_, i, arr) => arr.length < 120 || i % 2 === 0 || i === arr.length - 1) : []), [sim]);

  return (
    <>
      <PageHeader
        eyebrow="Signature feature"
        title="What-If Lab"
        description="Test a decision against your real cash flow before you make it. Every figure comes from FinAura’s deterministic engine. A simulation for exploration, not financial advice."
        actions={
          <>
            <label className="flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-border bg-background-2 px-3 text-[13px] text-muted-foreground">
              <Switch checked={includeDisc} onCheckedChange={setIncludeDisc} aria-label="Include everyday spending" /> Everyday spending
            </label>
            <Segmented
              value={horizon}
              onChange={setHorizon}
              options={[
                { value: 30, label: '30d' },
                { value: 90, label: '90d' },
                { value: 180, label: '180d' },
              ]}
            />
            <Button variant="ghost" onClick={reset} disabled={!hasScenario && !draft}>
              <RotateCcw /> Reset
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Left: builder + saved scenarios */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FlaskConical className="size-4 text-primary" /> {draft ? (editingId ? 'Edit scenario' : 'New decision') : 'Start with a decision'}
                </CardTitle>
                <CardDescription>{draft ? 'The simulation updates as you adjust.' : 'Pick a common decision or build your own.'}</CardDescription>
              </div>
              {draft && (
                <Button variant="ghost" size="icon-sm" onClick={closeBuilder} aria-label="Close builder">
                  <X />
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <AnimatePresence mode="wait" initial={false}>
                {draft ? (
                  <motion.div key="builder" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    <DecisionBuilder draft={draft} setDraft={setDraft} recurring={fin.state.recurring} onSave={save} saving={saving} editingId={editingId} onDiscard={closeBuilder} />
                  </motion.div>
                ) : (
                  <motion.div key="presets" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid grid-cols-2 gap-2">
                    {PRESETS.map((p) => (
                      <button
                        key={p.name}
                        onClick={() => setDraft(newDraft(fin.today, p, fin.state.recurring))}
                        className="group flex cursor-pointer flex-col items-start gap-2 rounded-lg border border-border bg-background-2/60 p-3 text-left transition-colors hover:border-primary/40 hover:bg-primary-soft"
                      >
                        <p.icon className="size-4 text-muted-foreground group-hover:text-primary" />
                        <span className="text-[12.5px] font-medium leading-snug">{p.name}</span>
                      </button>
                    ))}
                    <Button variant="secondary" className="col-span-2 mt-1" onClick={() => setDraft(newDraft(fin.today, {}, fin.state.recurring))}>
                      <Plus /> Custom decision
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Saved scenarios</CardTitle>
                <CardDescription>Tick several to stack decisions together</CardDescription>
              </div>
              <Badge>{saved.length}</Badge>
            </CardHeader>
            <CardContent className="px-3">
              {saved.length === 0 ? (
                <p className="px-2 py-4 text-center text-[13px] text-muted-foreground">Save a decision to compare it later.</p>
              ) : (
                <ul className="space-y-1">
                  {saved.map((s) => {
                    const Icon = TYPE_ICON[s.scenarioType] || FlaskConical;
                    const on = selected.has(s.id);
                    return (
                      <li key={s.id} className={cn('group flex items-center gap-2.5 rounded-lg px-2 py-2', on ? 'bg-primary-soft' : 'hover:bg-accent/60', editingId === s.id && 'ring-1 ring-primary/40')}>
                        <button
                          onClick={() => toggle(s.id)}
                          role="checkbox"
                          aria-checked={on}
                          aria-label={`Include ${s.name}`}
                          className={cn('grid size-4 shrink-0 cursor-pointer place-items-center rounded border', on ? 'border-primary bg-primary text-primary-foreground' : 'border-border-strong')}
                        >
                          {on && <Check className="size-3" strokeWidth={3} />}
                        </button>
                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                        <button className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => toggle(s.id)}>
                          <div className="truncate text-[13px] font-medium">{s.name}</div>
                          <div className="truncate text-[11px] text-muted-foreground">
                            {SCENARIO_TYPES[s.scenarioType]?.label}
                            {s.scenarioType !== 'cancel_recurring' && ` · ${formatINR(s.amount)}${RECURRING_TYPES.has(s.scenarioType) ? `/${PER[s.frequency] || 'mo'}` : ''}`} · {formatDate(s.startDate)}
                          </div>
                        </button>
                        <div className="flex opacity-60 group-hover:opacity-100">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${s.name}`}
                            onClick={() => {
                              setEditingId(s.id);
                              setDraft({ ...s, targetId: s.targetId || null });
                            }}
                          >
                            <Pencil />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${s.name}`} onClick={() => setDeleting(s)}>
                            <Trash2 />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: results */}
        <div className="min-w-0 space-y-4">
          {error && !sim ? (
            <ErrorState error={error} />
          ) : !sim ? (
            <Skeleton className="h-[520px]" />
          ) : (
            <>
              <Card className={cn('overflow-hidden transition-opacity', loading && 'opacity-75')}>
                <div className="grid border-b border-border md:grid-cols-[1fr_auto_1fr]">
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                      <span className="w-4 border-t-2 border-dashed" style={{ borderColor: 'var(--chart-baseline)' }} /> Baseline
                    </div>
                    <div className="mt-2 font-figure text-[26px] font-semibold">{formatINR(c.baselineEnd)}</div>
                    <div className="text-xs text-muted-foreground">Projected in {horizon} days without changes</div>
                  </div>
                  <div className="hidden items-center md:flex">
                    <ArrowRight className="size-5 text-subtle-foreground" />
                  </div>
                  <div className="border-t border-border p-5 md:border-l md:border-t-0">
                    <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-primary">
                      <span className="h-0.5 w-4 rounded" style={{ background: 'var(--chart-income)' }} /> Simulated
                    </div>
                    <div className={cn('mt-2 font-figure text-[26px] font-semibold', c.simulatedEnd < 0 && 'text-negative')}>{formatINR(c.simulatedEnd)}</div>
                    <div className={cn('text-xs font-medium', !hasScenario ? 'text-muted-foreground' : c.endDifference >= 0 ? 'text-positive' : 'text-negative')}>
                      {hasScenario ? `${formatINR(c.endDifference, { sign: true })} vs baseline` : 'Add a decision to compare'}
                    </div>
                  </div>
                </div>
                <CardContent>
                  {!hasScenario && (
                    <div className="mb-3 flex items-center gap-2 rounded-lg border border-dashed border-border-strong px-3 py-2 text-[13px] text-muted-foreground">
                      <Wallet className="size-4 shrink-0" /> Showing your baseline future. Choose a decision on the left to see how it changes.
                    </div>
                  )}
                  <ScenarioChart data={series} threshold={sim.baseline.lowBalanceThreshold} />
                </CardContent>
              </Card>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Metric
                  label="Lowest balance"
                  value={formatINR(c.simulatedLowest.balance)}
                  sub={`${formatDate(c.simulatedLowest.date)} · baseline ${formatINR(c.baselineLowest.balance, { compact: true })}`}
                  tone={c.simulatedLowest.balance < 0 ? 'negative' : c.simulatedLowest.balance < sim.baseline.lowBalanceThreshold ? 'warning' : undefined}
                />
                <Metric
                  label="Monthly impact"
                  value={formatINR(c.monthlyImpact, { sign: true })}
                  sub="Recurring change per month"
                  tone={c.monthlyImpact > 0 ? 'positive' : c.monthlyImpact < 0 ? 'negative' : undefined}
                  hint="Monthly equivalent of the recurring decisions (weekly ×52/12, quarterly ÷3, yearly ÷12)."
                />
                <Metric
                  label={c.savingsAccumulated ? 'Moved to savings' : 'One-time spending'}
                  value={formatINR(c.savingsAccumulated || c.oneTimeTotal)}
                  sub={c.savingsAccumulated ? `Over the next ${horizon} days` : `Purchases within ${horizon} days`}
                  tone={c.savingsAccumulated ? 'positive' : undefined}
                />
                <Metric label="Days below zero" value={c.negativeDays} sub={c.daysToFirstNegative != null ? `First on day ${c.daysToFirstNegative}` : 'None projected'} tone={c.negativeDays ? 'negative' : 'positive'} />
              </div>

              {hasScenario && sim.warnings.length > 0 ? (
                <Card className="border-negative/25">
                  <CardContent className="space-y-3">
                    {sim.warnings.map((w) => (
                      <div key={w.message} className="flex gap-3 text-[13px]">
                        {w.severity === 'critical' ? <AlertOctagon className="mt-0.5 size-4 shrink-0 text-negative" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />}
                        <span>{w.message}</span>
                      </div>
                    ))}
                    {c.obligationsAtRisk.length > 0 && (
                      <div className="rounded-lg border border-border bg-background-2 p-3">
                        <div className="mb-2 text-xs font-medium text-muted-foreground">Obligations that would not be covered</div>
                        <ul className="space-y-1">
                          {c.obligationsAtRisk.slice(0, 6).map((o) => (
                            <li key={`${o.sourceId}-${o.date}`} className="flex justify-between gap-3 text-[13px]">
                              <span className="truncate">
                                {o.title} <span className="text-muted-foreground">· {formatDate(o.date)}</span>
                              </span>
                              <span className="tnum shrink-0 text-negative">{formatINR(o.simulatedBalance)} after</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ) : hasScenario ? (
                <div className="flex items-center gap-3 rounded-xl border border-positive/20 bg-positive/5 p-3.5 text-[13px]">
                  <ShieldCheck className="size-4 shrink-0 text-positive" />
                  Your scheduled obligations stay covered and the balance stays above your comfort threshold in this simulation.
                </div>
              ) : null}

              {sim.comparisonTable.length > 1 && (
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Compare decisions</CardTitle>
                      <CardDescription>Each decision on its own vs the baseline · {horizon} days · best first</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="overflow-x-auto">
                    <table className="w-full min-w-[600px] text-[13px]">
                      <thead className="text-left text-xs text-muted-foreground">
                        <tr className="border-b border-border">
                          <th className="pb-2 font-medium">Decision</th>
                          <th className="pb-2 font-medium">Trend</th>
                          <th className="pb-2 text-right font-medium">End balance</th>
                          <th className="pb-2 text-right font-medium">vs baseline</th>
                          <th className="pb-2 text-right font-medium">Lowest</th>
                          <th className="pb-2 text-right font-medium">Monthly</th>
                          <th className="pb-2 text-right font-medium">Risk</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...sim.comparisonTable]
                          .sort((a, b) => b.endDifference - a.endDifference)
                          .map((r) => (
                            <tr key={r.id} className="border-b border-border/60 last:border-0">
                              <td className="max-w-[200px] truncate py-2.5 pr-3 font-medium">{r.name}</td>
                              <td className="w-24 py-1">
                                <Sparkline values={r.series} positive={r.endDifference >= 0} />
                              </td>
                              <td className="tnum py-2.5 text-right">{formatINR(r.endBalance)}</td>
                              <td className={cn('tnum py-2.5 text-right font-medium', r.endDifference >= 0 ? 'text-positive' : 'text-negative')}>{formatINR(r.endDifference, { sign: true })}</td>
                              <td className={cn('tnum py-2.5 text-right', r.lowest.balance < 0 && 'text-negative')}>{formatINR(r.lowest.balance)}</td>
                              <td className="tnum py-2.5 text-right">{r.monthlyImpact ? formatINR(r.monthlyImpact, { sign: true }) : '—'}</td>
                              <td className="py-2.5 text-right">
                                {r.negativeDays || r.obligationsAtRisk ? <Badge tone="negative">High</Badge> : r.lowest.balance < sim.baseline.lowBalanceThreshold ? <Badge tone="warning">Watch</Badge> : <Badge tone="positive">Low</Badge>}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              )}

              <details className="group rounded-xl border border-border bg-card/50 p-4 text-[12.5px] text-muted-foreground">
                <summary className="cursor-pointer list-none font-medium text-foreground">
                  Assumptions behind this simulation <span className="font-normal text-muted-foreground group-open:hidden">· show</span>
                </summary>
                <ul className="mt-3 space-y-1.5">
                  {sim.assumptions.map((a) => (
                    <li key={a}>• {a}</li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.name}”?`}
        description="The saved scenario will be removed. Your real financial data is not affected."
        confirmLabel="Delete"
        onConfirm={async () => {
          try {
            await fin.deleteScenario(deleting.id);
            setSelected((s) => {
              const n = new Set(s);
              n.delete(deleting.id);
              return n;
            });
            if (editingId === deleting.id) closeBuilder();
            setDeleting(null);
            toast.success('Scenario deleted');
          } catch (e) {
            toast.error(e.message);
          }
        }}
      />
    </>
  );
}
