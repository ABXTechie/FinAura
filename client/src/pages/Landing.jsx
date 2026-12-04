import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  Check,
  Copy,
  Cpu,
  Eye,
  FlaskConical,
  HeartPulse,
  KeyRound,
  Lock,
  Receipt,
  Repeat,
  ServerCog,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Waves,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { formatINR } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Wordmark } from '@/components/Logo';
import { AssistantPreview, DashboardPreview, HealthMini, WhatIfPreview, useDemoPreview } from '@/components/landing/previews';
import { GoogleGlyph } from './Login';

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-80px' },
  transition: { duration: 0.6, ease: [0.2, 0.8, 0.2, 1] },
};

function Eyebrow({ children }) {
  return <div className="mb-4 inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-primary">{children}</div>;
}

function SectionHeading({ eyebrow, title, body, center }) {
  return (
    <motion.div {...fadeUp} className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="text-gradient text-3xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[42px]">{title}</h2>
      {body && <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground sm:text-base">{body}</p>}
    </motion.div>
  );
}

function GoogleButton({ size = 'lg', className }) {
  const { status } = useAuth();
  const navigate = useNavigate();
  return (
    <Button size={size} variant="secondary" className={className} onClick={() => navigate(status === 'signed-in' ? '/app' : '/login')}>
      <GoogleGlyph /> {status === 'signed-in' ? 'Open my dashboard' : 'Continue with Google'}
    </Button>
  );
}

export default function Landing() {
  const demo = useDemoPreview();
  const r = demo.recurring;
  const dup = r.duplicates[0];
  const price = r.priceChanges.find((p) => p.change > 0);

  return (
    <div data-theme="dark" className="min-h-dvh overflow-x-hidden bg-background text-foreground">
      {/* Nav */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5">
          <Link to="/" aria-label="FinAura home">
            <Wordmark />
          </Link>
          <nav className="hidden items-center gap-6 text-[13px] text-muted-foreground md:flex">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#what-if" className="hover:text-foreground">What-If Lab</a>
            <a href="#intelligence" className="hover:text-foreground">Intelligence</a>
            <a href="#security" className="hover:text-foreground">Security</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link to="/login">Sign in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link to="/demo">
                Live demo <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative pt-32 sm:pt-40">
        <div className="bg-grid mask-radial pointer-events-none absolute inset-0 h-[900px]" />
        <div className="pointer-events-none absolute left-1/2 top-20 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-primary/[0.09] blur-[120px]" />
        <div className="relative mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-4xl text-center">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-border-strong bg-card/60 py-1 pl-1 pr-3 text-xs text-muted-foreground">
              <span className="rounded-full bg-primary-soft px-2 py-0.5 font-medium text-primary">New</span>
              What-If Lab: simulate a decision before you make it
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.05 }} className="text-gradient text-[44px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[68px] lg:text-[76px]">
              Your money has a future.
              <br />
              <span className="bg-gradient-to-r from-primary via-emerald-300 to-primary bg-clip-text text-transparent">See it.</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.12 }} className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Understand where your money goes, anticipate what’s coming next, and make smarter financial decisions before they happen.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.18 }} className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild className="w-full sm:w-auto">
                <Link to="/demo">
                  Explore Live Demo <ArrowRight />
                </Link>
              </Button>
              <GoogleButton className="w-full sm:w-auto" />
            </motion.div>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-4 text-xs text-subtle-foreground">
              No sign-up needed for the demo · Fictional data · INR-first
            </motion.p>
          </div>

          <motion.div initial={{ opacity: 0, y: 40, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.9, delay: 0.25, ease: [0.2, 0.8, 0.2, 1] }} className="relative mx-auto mt-16 max-w-5xl">
            <div className="pointer-events-none absolute -inset-x-10 -bottom-10 top-10 rounded-[40px] bg-primary/10 blur-3xl" />
            <div className="relative">
              <DashboardPreview demo={demo} />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Problem */}
      <section className="relative mx-auto max-w-6xl px-5 py-28 sm:py-36">
        <SectionHeading
          eyebrow="The problem"
          title={
            <>
              Most finance apps tell you what happened to your money.
              <span className="text-primary"> FinAura shows you what happens next.</span>
            </>
          }
        />
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-3">
          {[
            { icon: Eye, k: 'Rear-view mirror', t: 'Expense trackers stop at history', b: 'A pie chart of last month can’t tell you whether rent clears after your next big purchase.' },
            { icon: CalendarClock, k: 'Invisible obligations', t: 'Bills arrive on their own schedule', b: 'Rent on the 5th, insurance on the 23rd, a quarterly broadband bill — they collide when you least expect it.' },
            { icon: FlaskConical, k: 'Decisions in the dark', t: 'Big choices are made on gut feel', b: 'A ₹60,000 laptop, a new EMI, a trip. FinAura simulates each against your real cash flow first.' },
          ].map((x, i) => (
            <motion.div key={x.k} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.08 }} className="bg-background p-7">
              <x.icon className="size-5 text-primary" />
              <div className="mt-5 text-xs font-medium uppercase tracking-[0.14em] text-subtle-foreground">{x.k}</div>
              <h3 className="mt-2 text-lg font-medium tracking-tight">{x.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{x.b}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Features bento */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-28 sm:pb-36">
        <SectionHeading eyebrow="Core features" title="One deterministic engine. Every view of your money." body="Transactions, subscriptions, forecasts, simulations and your health score all run on the same tested calculation engine — so every number agrees with every other number." />
        <div className="mt-14 grid gap-4 md:grid-cols-6">
          <motion.div {...fadeUp} className="surface rounded-2xl p-6 md:col-span-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Waves className="size-4 text-primary" /> Cash-flow forecasting
            </div>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">Day-by-day projected balance for the next 7, 15 and 30 days, from scheduled income, bills, EMIs and recurring payments — with low-balance warnings and every assumption shown.</p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {[7, 15, 30].map((d) => (
                <div key={d} className="rounded-xl border border-border bg-background-2/70 p-3">
                  <div className="text-[11px] text-muted-foreground">In {d} days</div>
                  <div className="mt-1 font-figure text-base font-semibold">{formatINR(demo.overview.forecastPreview[d].balance)}</div>
                </div>
              ))}
            </div>
          </motion.div>
          <motion.div {...fadeUp} className="surface rounded-2xl p-6 md:col-span-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Repeat className="size-4 text-primary" /> Subscription intelligence
            </div>
            <p className="mt-2 text-sm text-muted-foreground">Monthly and yearly cost of everything that repeats, plus renewals you’d forget.</p>
            <div className="mt-5 space-y-2">
              {dup && (
                <div className="flex gap-2 rounded-lg border border-warning/25 bg-warning/5 p-2.5 text-xs">
                  <Copy className="mt-0.5 size-3.5 shrink-0 text-warning" /> <span className="text-muted-foreground">{dup.reason}</span>
                </div>
              )}
              {price && (
                <div className="flex gap-2 rounded-lg border border-negative/25 bg-negative/5 p-2.5 text-xs">
                  <TrendingUp className="mt-0.5 size-3.5 shrink-0 text-negative" />
                  <span className="text-muted-foreground">
                    {price.name}: {formatINR(price.previous)} → {formatINR(price.current)}
                  </span>
                </div>
              )}
            </div>
          </motion.div>
          <motion.div {...fadeUp} className="surface rounded-2xl p-6 md:col-span-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Receipt className="size-4 text-primary" /> Effortless transactions
            </div>
            <p className="mt-2 text-sm text-muted-foreground">Add income and expenses in seconds. Type “Swiggy” or “Uber” and the category fills itself. Repeated taps never create duplicates.</p>
            <div className="mt-5 flex flex-wrap gap-1.5">
              {['Swiggy → Food', 'Uber → Transport', 'BigBasket → Groceries', 'Netflix → Subscriptions'].map((t) => (
                <span key={t} className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground">
                  {t}
                </span>
              ))}
            </div>
          </motion.div>
          <motion.div {...fadeUp} className="surface rounded-2xl p-6 md:col-span-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium">
                <HeartPulse className="size-4 text-primary" /> Health score
              </div>
              <span className="font-figure text-2xl font-semibold">{demo.health.score}</span>
            </div>
            <p className="mb-4 mt-2 text-sm text-muted-foreground">Five measurable factors, transparent weights. No black box.</p>
            <HealthMini demo={demo} />
          </motion.div>
          <motion.div {...fadeUp} className="surface rounded-2xl p-6 md:col-span-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="size-4 text-primary" /> Ask FinAura
            </div>
            <p className="mt-2 text-sm text-muted-foreground">Plain-language questions, answered from computed figures. The AI explains; it never invents numbers.</p>
            <div className="mt-5 space-y-1.5 text-xs">
              {['Where did most of my money go?', 'Which category increased the most?', 'Can I afford a ₹25,000 phone?'].map((q) => (
                <div key={q} className="rounded-lg border border-border bg-background-2/60 px-3 py-2 text-muted-foreground">
                  {q}
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* What-If */}
      <section id="what-if" className="relative scroll-mt-20 border-y border-border bg-background-2/40 py-28 sm:py-36">
        <div className="bg-grid mask-radial pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-6xl px-5">
          <div className="grid items-end gap-6 lg:grid-cols-2">
            <SectionHeading eyebrow={<><FlaskConical className="size-3.5" /> The What-If Lab</>} title="Simulate the decision. Then make it." />
            <motion.p {...fadeUp} className="text-[15px] leading-relaxed text-muted-foreground lg:pb-2">
              Drag the slider. FinAura re-runs Alex’s next 60 days with the decision applied — against real scheduled rent, EMIs, insurance and salary — and tells you exactly when, and by how much, things get tight.
            </motion.p>
          </div>
          <motion.div {...fadeUp} className="mt-12">
            <WhatIfPreview demo={demo} />
          </motion.div>
          <motion.div {...fadeUp} className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[13px] text-muted-foreground">
            {['Baseline vs simulated futures', 'Stack and compare scenarios', 'Obligations-at-risk detection', 'One-time, recurring, EMI & cancellation'].map((t) => (
              <span key={t} className="flex items-center gap-2">
                <Check className="size-4 text-primary" /> {t}
              </span>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Intelligence + assistant */}
      <section id="intelligence" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-28 sm:py-36">
        <div className="grid items-center gap-14 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow={<><BrainCircuit className="size-3.5" /> Financial intelligence</>} title="Answers you can audit." body="Ask FinAura works like a careful analyst: it identifies what you’re asking, computes the figures with the engine, and only then lets an AI model explain them. Every rupee amount in an AI answer is checked against the computed figures — anything unverifiable is replaced with the engine’s own answer." />
            <motion.ol {...fadeUp} className="mt-8 space-y-4">
              {[
                [Cpu, 'Deterministic engine computes the facts', 'Spending, forecasts and simulations in tested JavaScript.'],
                [ServerCog, 'Backend shares only a summary', 'The model never gets database access or your raw history.'],
                [Sparkles, 'AI explains in plain language', 'Gemini or Groq — and a full engine fallback when offline.'],
              ].map(([Icon, t, b], i) => (
                <li key={t} className="flex gap-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-border-strong bg-card-2">
                    <Icon className="size-4 text-primary" />
                  </span>
                  <div>
                    <div className="text-sm font-medium">
                      <span className="tnum mr-2 text-subtle-foreground">0{i + 1}</span>
                      {t}
                    </div>
                    <div className="mt-0.5 text-[13px] text-muted-foreground">{b}</div>
                  </div>
                </li>
              ))}
            </motion.ol>
          </div>
          <motion.div {...fadeUp}>
            <AssistantPreview demo={demo} />
          </motion.div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-28 sm:pb-36">
        <SectionHeading center eyebrow={<><ShieldCheck className="size-3.5" /> Privacy & security</>} title="Built like it’s holding real money. Because it is." />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [KeyRound, 'Verified identity', 'Google sign-in through Firebase. Every API call carries an ID token verified server-side.'],
            [Lock, 'Private by construction', 'Every query is scoped to your verified account. Client-supplied user IDs are never trusted.'],
            [ShieldCheck, 'No bank credentials', 'No bank logins, card numbers, UPI PINs or OTPs. FinAura never asks for them.'],
            [Eye, 'Isolated demo', 'The public demo runs on fictional data in your browser and can’t touch any real record.'],
          ].map(([Icon, t, b], i) => (
            <motion.div key={t} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.06 }} className="surface rounded-2xl p-6">
              <Icon className="size-5 text-primary" />
              <h3 className="mt-4 text-[15px] font-medium">{t}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{b}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative mx-auto max-w-6xl px-5 pb-28">
        <motion.div {...fadeUp} className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-b from-primary/[0.08] to-transparent px-6 py-16 text-center sm:py-20">
          <div className="bg-grid mask-radial pointer-events-none absolute inset-0" />
          <div className="relative">
            <h2 className="text-gradient mx-auto max-w-2xl text-3xl font-semibold tracking-[-0.03em] sm:text-5xl">See your next 30 days in 30 seconds.</h2>
            <p className="mx-auto mt-4 max-w-lg text-muted-foreground">Open the live demo — no account, no setup — or sign in to start tracking your own money privately.</p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link to="/demo">
                  Explore Live Demo <ArrowRight />
                </Link>
              </Button>
              <GoogleButton />
            </div>
          </div>
        </motion.div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-[13px] text-muted-foreground md:flex-row md:items-center md:justify-between">
          <div>
            <Wordmark />
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-subtle-foreground">
              FinAura provides estimates and simulations for personal planning. It is not a bank, not a credit bureau, and does not provide financial advice. Demo data is fictional.
            </p>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/demo" className="hover:text-foreground">Live demo</Link>
            <Link to="/demo/what-if" className="hover:text-foreground">What-If Lab</Link>
            <Link to="/demo/ask" className="hover:text-foreground">Ask FinAura</Link>
            <Link to="/login" className="hover:text-foreground">Sign in</Link>
            <a href="#security" className="hover:text-foreground">Security</a>
          </nav>
        </div>
        <div className="border-t border-border py-4 text-center text-[11px] text-subtle-foreground">© {new Date().getFullYear()} FinAura · Made in India · ₹</div>
      </footer>
    </div>
  );
}
