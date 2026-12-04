import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowLeftRight, CircleCheck, FlaskConical, HeartPulse, LayoutDashboard, Laptop, PiggyBank, Plane, Repeat, ShieldCheck, Smartphone, Sparkles, Waves } from 'lucide-react';
import { generateDemoData } from '@shared/seed/demo.js';
import { buildHealth, buildOverview, buildRecurring, buildSimulation, normalizeState } from '@shared/engine/dashboard.js';
import { groundQuestion } from '@shared/engine/assistant.js';
import { addDays, todayISO } from '@shared/engine/dates.js';
import { formatDate, formatINR, formatPct } from '@/lib/format';
import { categoryColor, foldCategories } from '@/lib/charts';
import { cn } from '@/lib/utils';
import { BalanceAreaChart, ScenarioChart } from '../charts/Charts';
import { Slider } from '../ui/misc';

// One deterministic demo dataset powers every preview on the landing page — the same
// numbers a visitor sees after clicking "Explore Live Demo".
export function useDemoPreview() {
  return useMemo(() => {
    const today = todayISO('Asia/Kolkata');
    const state = generateDemoData(today);
    return { today, state, overview: buildOverview(state, today, { preset: 'last_3_months' }), recurring: buildRecurring(state, today), health: buildHealth(state, today) };
  }, []);
}

function WindowChrome({ children, label }) {
  return (
    <div className="surface overflow-hidden rounded-2xl shadow-[0_40px_120px_-40px_rgb(16_185_129/0.35)]">
      <div className="flex items-center gap-2 border-b border-border bg-background-2/70 px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-white/10" />
        <span className="size-2.5 rounded-full bg-white/10" />
        <span className="size-2.5 rounded-full bg-white/10" />
        <span className="ml-3 truncate rounded-md border border-border bg-background px-3 py-0.5 font-mono text-[11px] text-subtle-foreground">{label}</span>
      </div>
      {children}
    </div>
  );
}

export function DashboardPreview({ demo }) {
  const { overview: o, today } = demo;
  const [hover, setHover] = useState(1);
  const cats = foldCategories(o.categories).slice(0, 5);
  const max = Math.max(...cats.map((c) => c.amount));
  const nav = [LayoutDashboard, ArrowLeftRight, Repeat, Waves, FlaskConical, HeartPulse, Sparkles];
  return (
    <WindowChrome label="finaura.app/demo">
      <div className="flex">
        <div className="hidden w-14 shrink-0 flex-col items-center gap-3 border-r border-border py-4 sm:flex">
          {nav.map((Icon, i) => (
            <button key={i} onMouseEnter={() => setHover(i)} className={cn('grid size-8 place-items-center rounded-lg transition-colors', i === 0 ? 'bg-accent text-primary' : 'text-subtle-foreground hover:text-foreground')} aria-hidden tabIndex={-1}>
              <Icon className="size-4" />
            </button>
          ))}
        </div>
        <div className="min-w-0 flex-1 p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {[
              ['Current balance', formatINR(o.balance.current), null],
              ['Projected · 30d', formatINR(o.balance.projected30), o.balance.projected30 >= o.balance.current ? 'up' : 'down'],
              ['Spent · 3 months', formatINR(o.period.expenses), null],
              ['Savings rate', formatPct(o.period.savingsRate), null],
            ].map(([k, v, t], i) => (
              <div key={k} className={cn('rounded-xl border border-border bg-background-2/70 p-3 transition-colors', hover === i + 1 && 'border-primary/30')} onMouseEnter={() => setHover(i + 1)}>
                <div className="text-[10.5px] text-muted-foreground">{k}</div>
                <div className={cn('mt-1 font-figure text-[15px] font-semibold sm:text-base', t === 'up' && 'text-positive')}>{v}</div>
              </div>
            ))}
          </div>
          <div className="mt-2.5 grid gap-2.5 md:grid-cols-5">
            <div className="rounded-xl border border-border bg-background-2/70 p-3 md:col-span-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium">Projected balance · next 30 days</span>
                <span className="text-subtle-foreground">estimated</span>
              </div>
              <div className="-mx-1 mt-1">
                <BalanceAreaChart data={o.forecastPreview} height={150} tooltipTitle={(p) => formatDate(p.date)} name="Projected" />
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background-2/70 p-3 md:col-span-2">
              <div className="text-[11px] font-medium">Where it went</div>
              <ul className="mt-2.5 space-y-2">
                {cats.map((c) => (
                  <li key={c.category} className="text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{c.category}</span>
                      <span className="tnum">{formatINR(c.amount, { compact: true })}</span>
                    </div>
                    <div className="mt-1 h-1 rounded-full bg-border">
                      <motion.div className="h-full rounded-full" style={{ background: categoryColor(c.category) }} initial={{ width: 0 }} whileInView={{ width: `${(c.amount / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-2.5 grid gap-2.5 md:grid-cols-2">
            {o.upcoming.slice(0, 2).map((u) => (
              <div key={`${u.sourceId}${u.date}`} className="flex items-center justify-between rounded-xl border border-border bg-background-2/70 px-3 py-2 text-[11px]">
                <span className="truncate text-muted-foreground">
                  {formatDate(u.date)} · {u.title}
                </span>
                <span className={cn('tnum shrink-0 font-medium', u.amount > 0 && 'text-positive')}>{formatINR(u.amount, { sign: true })}</span>
              </div>
            ))}
          </div>
          <div className="sr-only">Preview generated on {today}</div>
        </div>
      </div>
    </WindowChrome>
  );
}

const WHATIF_PRESETS = [
  { id: 'laptop', label: 'Laptop', icon: Laptop, scenario: { scenarioType: 'purchase', amount: 60000, name: '₹60,000 laptop' } },
  { id: 'phone', label: 'Phone', icon: Smartphone, scenario: { scenarioType: 'purchase', amount: 25000, name: '₹25,000 phone' } },
  { id: 'trip', label: 'Vacation', icon: Plane, scenario: { scenarioType: 'vacation', amount: 45000, name: 'Manali trip' } },
  { id: 'save', label: 'Save monthly', icon: PiggyBank, scenario: { scenarioType: 'savings', amount: 5000, frequency: 'monthly', name: 'Save ₹5,000/month' } },
];

export function WhatIfPreview({ demo }) {
  const [preset, setPreset] = useState(WHATIF_PRESETS[0]);
  const [amount, setAmount] = useState(WHATIF_PRESETS[0].scenario.amount);
  useEffect(() => {
    setAmount(preset.scenario.amount);
  }, [preset]);
  const sim = useMemo(() => {
    const s = { id: 'p', startDate: addDays(demo.today, 5), frequency: 'none', duration: 0, ...preset.scenario, amount };
    return buildSimulation(demo.state, demo.today, [s], { horizonDays: 60 });
  }, [demo, preset, amount]);
  const c = sim.comparison;
  const max = preset.scenario.scenarioType === 'savings' ? 30000 : 250000;
  return (
    <WindowChrome label="finaura.app/demo/what-if">
      <div className="grid gap-0 lg:grid-cols-[260px_1fr]">
        <div className="space-y-4 border-b border-border p-5 lg:border-b-0 lg:border-r">
          <div className="text-xs font-medium uppercase tracking-[0.12em] text-primary">Decision</div>
          <div className="grid grid-cols-2 gap-1.5">
            {WHATIF_PRESETS.map((p) => (
              <button key={p.id} onClick={() => setPreset(p)} className={cn('flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors', preset.id === p.id ? 'border-primary/50 bg-primary-soft text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}>
                <p.icon className="size-3.5" /> {p.label}
              </button>
            ))}
          </div>
          <div>
            <div className="mb-2 flex items-baseline justify-between text-xs">
              <span className="text-muted-foreground">{preset.scenario.scenarioType === 'savings' ? 'Per month' : 'Amount'}</span>
              <span className="font-figure text-base font-semibold">{formatINR(amount)}</span>
            </div>
            <Slider value={[amount]} min={preset.scenario.scenarioType === 'savings' ? 500 : 5000} max={max} step={preset.scenario.scenarioType === 'savings' ? 500 : 5000} onValueChange={([v]) => setAmount(v)} aria-label="Decision amount" />
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Balance in 60 days</span>
              <span className="tnum font-medium">{formatINR(c.simulatedEnd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">vs baseline</span>
              <span className={cn('tnum font-medium', c.endDifference < 0 ? 'text-negative' : 'text-positive')}>{formatINR(c.endDifference, { sign: true })}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Lowest point</span>
              <span className={cn('tnum font-medium', c.simulatedLowest.balance < 0 && 'text-negative')}>{formatINR(c.simulatedLowest.balance)}</span>
            </div>
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={sim.warnings.length ? sim.warnings[0].severity : 'ok'} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn('flex gap-2 rounded-lg border p-2.5 text-[11.5px] leading-relaxed', sim.warnings.length ? 'border-negative/30 bg-negative/5' : 'border-positive/25 bg-positive/5')}>
              {sim.warnings.length ? <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-negative" /> : <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-positive" />}
              <span className="text-muted-foreground">{sim.warnings.length ? sim.warnings[0].message : 'Upcoming bills stay covered with this decision.'}</span>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="p-4 sm:p-5">
          <ScenarioChart data={sim.series} height={300} threshold={5000} />
        </div>
      </div>
    </WindowChrome>
  );
}

const CHAT_QUESTIONS = ['How much am I spending on subscriptions annually?', 'What happens if I save ₹5,000 every month?', 'How much money will remain after upcoming bills?'];

export function AssistantPreview({ demo }) {
  const [i, setI] = useState(0);
  const g = useMemo(() => groundQuestion(normalizeState(demo.state), demo.today, CHAT_QUESTIONS[i]), [demo, i]);
  return (
    <WindowChrome label="finaura.app/demo/ask">
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap gap-1.5">
          {CHAT_QUESTIONS.map((q, k) => (
            <button key={q} onClick={() => setI(k)} className={cn('cursor-pointer rounded-full border px-3 py-1 text-[11.5px] transition-colors', k === i ? 'border-primary/50 bg-primary-soft text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}>
              {q.replace('How much ', '').replace('What happens if ', 'If ').replace('?', '')}
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="space-y-4">
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2 text-[13px] text-primary-foreground">{CHAT_QUESTIONS[i]}</div>
            </div>
            <div className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary-soft">
                <Sparkles className="size-3.5 text-primary" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="mb-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {g.facts.slice(0, 3).map((f) => (
                    <div key={f.label} className="rounded-lg border border-border bg-background-2/70 px-2.5 py-1.5">
                      <div className="truncate text-[10px] text-muted-foreground">{f.label}</div>
                      <div className="tnum truncate text-[12px] font-semibold">{f.value}</div>
                    </div>
                  ))}
                </div>
                <p className="text-[13px] leading-relaxed text-muted-foreground">{g.fallback.replace(/\*\*/g, '')}</p>
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-subtle-foreground">
                  <CircleCheck className="size-3 text-primary" /> Figures computed by the FinAura engine
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </WindowChrome>
  );
}

export function HealthMini({ demo }) {
  const h = demo.health;
  return (
    <div className="space-y-2.5">
      {h.metrics.map((m, k) => (
        <div key={m.key}>
          <div className="flex justify-between text-[11.5px]">
            <span className="text-muted-foreground">{m.label}</span>
            <span className="tnum">{m.score}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-border">
            <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} whileInView={{ width: `${m.score}%` }} viewport={{ once: true }} transition={{ duration: 0.8, delay: k * 0.07 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

