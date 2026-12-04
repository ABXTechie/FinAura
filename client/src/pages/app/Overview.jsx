import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarClock, CircleAlert, CircleCheck, Info, Lightbulb, PiggyBank, Plus, Repeat, TrendingDown, TrendingUp, Wallet, ArrowLeftRight } from 'lucide-react';
import { useFinance } from '@/context/FinanceContext';
import { useAsync } from '@/hooks/useAsync';
import { formatINR, formatPct, formatDate, relativeDays, diffDays } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, Skeleton } from '@/components/ui/misc';
import { EmptyState, ErrorState, InfoHint, PageHeader, StatTile } from '@/components/common';
import { RangePicker } from '@/components/RangePicker';
import { BalanceAreaChart, CategoryBreakdown, IncomeExpenseBars } from '@/components/charts/Charts';
import { CompactTxRow } from '@/components/TransactionRow';
import { TransactionForm } from '@/components/forms/TransactionForm';
import { TRACK } from '@/lib/goals';
import { goalColor } from '@/lib/charts';

const insightIcon = { positive: CircleCheck, negative: CircleAlert, warning: CircleAlert, neutral: Info };
const insightTone = { positive: 'text-positive', negative: 'text-negative', warning: 'text-warning', neutral: 'text-info' };

function greeting() {
  const h = Number(new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(new Date()));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function OverviewSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-4">
      <Skeleton className="h-[280px] lg:col-span-2 lg:row-span-2" />
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-[132px]" />
      ))}
      <Skeleton className="h-[340px] lg:col-span-2" />
      <Skeleton className="h-[340px] lg:col-span-2" />
    </div>
  );
}

export default function Overview() {
  const fin = useFinance();
  const navigate = useNavigate();
  const [range, setRange] = useState({ preset: 'last_3_months', custom: null });
  const [txOpen, setTxOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [showAllInsights, setShowAllInsights] = useState(false);
  const { data, error, loading } = useAsync(() => fin.getOverview({ preset: range.preset, custom: range.custom }), [fin.state, range.preset, range.custom?.from, range.custom?.to]);

  const name = (fin.mode === 'demo' ? fin.state.profile?.name : fin.user?.name)?.split(' ')[0];
  const isEmpty = fin.state.transactions.length === 0;

  return (
    <>
      <PageHeader
        guide="overview"
        title={`${greeting()}${name ? `, ${name}` : ''}`}
        description="Here’s where your money stands today."
        actions={
          <>
            <RangePicker preset={range.preset} custom={range.custom} today={fin.today} onChange={setRange} />
            <Button onClick={() => { setEditing(null); setTxOpen(true); }}>
              <Plus /> Add transaction
            </Button>
          </>
        }
      />

      {error && !data ? (
        <ErrorState error={error} onRetry={() => setRange({ ...range })} />
      ) : !data ? (
        <OverviewSkeleton />
      ) : isEmpty && fin.mode === 'personal' ? (
        <GettingStarted onAdd={() => setTxOpen(true)} />
      ) : (
        <div className={cn('grid grid-cols-2 gap-3 transition-opacity sm:gap-4 lg:grid-cols-4', loading && 'opacity-70')}>
          {/* Balance hero */}
          <Card className="relative col-span-2 overflow-hidden lg:row-span-2">
            <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" />
            <CardContent className="relative flex h-full flex-col">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                    <Wallet className="size-3.5" /> Current balance
                    <InfoHint>Your starting balance plus everything you’ve recorded up to today. FinAura doesn’t connect to your bank.</InfoHint>
                  </div>
                  <div className="mt-2 font-figure text-[34px] font-semibold leading-none sm:text-[40px]">{formatINR(data.balance.current)}</div>
                  <div className="mt-2 text-xs text-muted-foreground">As of {formatDate(fin.today, { withYear: true })}</div>
                </div>
              </div>
              <p className="mt-4 max-w-md text-[14px] leading-relaxed text-muted-foreground">
                {data.balance.nextIncome ? (
                  <>
                    After the bills due before your next income on {formatDate(data.balance.nextIncome.date)}, about{' '}
                    <b className={cn('tnum font-semibold', data.balance.available < 0 ? 'text-negative' : 'text-foreground')}>{formatINR(data.balance.available)}</b> is free to spend.{' '}
                  </>
                ) : (
                  <>
                    After upcoming bills, about <b className={cn('tnum font-semibold', data.balance.available < 0 ? 'text-negative' : 'text-foreground')}>{formatINR(data.balance.available)}</b> is free to spend.{' '}
                  </>
                )}
                In 30 days you’ll likely have <b className="tnum font-semibold text-foreground">{formatINR(data.balance.projected30)}</b>.
              </p>
              <div className="-mx-2 mt-4 flex-1">
                <BalanceAreaChart data={data.forecastPreview} height={150} tooltipTitle={(p) => `${formatDate(p.date)} · estimate`} name="Expected balance" />
              </div>
              <Link to={`${fin.basePath}/cash-flow`} className="mt-1 inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">
                See the day-by-day forecast <ArrowRight className="size-3.5" />
              </Link>
            </CardContent>
          </Card>

          <StatTile label="Income" icon={TrendingUp} value={formatINR(data.period.income)} delta={data.previous.income ? data.period.income / data.previous.income - 1 : null} deltaLabel="vs previous period" />
          <StatTile label="Spent" icon={TrendingDown} value={formatINR(data.period.expenses)} delta={data.previous.expenses ? data.period.expenses / data.previous.expenses - 1 : null} deltaLabel="vs previous period" invertDelta />
          <StatTile label="You saved" icon={PiggyBank} value={data.period.savingsRate == null ? '—' : formatPct(data.period.savingsRate)} hint="The share of your income you didn’t spend in this period (money moved to goals counts as saved)." tone={data.period.savingsRate != null && data.period.savingsRate < 0 ? 'negative' : undefined}>
            <div className="mt-2 text-xs text-muted-foreground">{formatINR(data.period.net)} of your income</div>
          </StatTile>
          <StatTile label="Repeating bills" icon={Repeat} value={`${formatINR(data.recurringMonthly)}`} hint="Rent, subscriptions and other bills that repeat, shown as a monthly cost.">
            <div className="mt-2 text-xs text-muted-foreground">per month · {formatINR(data.recurringYearly)} a year</div>
          </StatTile>

          {/* Charts */}
          <Card className="col-span-2">
            <CardHeader>
              <div>
                <CardTitle>Income vs expenses</CardTitle>
                <CardDescription>Money in (green) and out (orange) each month</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <IncomeExpenseBars data={data.monthly} height={270} />
            </CardContent>
          </Card>
          <Card className="col-span-2">
            <CardHeader>
              <div>
                <CardTitle>Where your money went</CardTitle>
                <CardDescription>
                  {data.range.label} · {formatDate(data.range.from)} – {formatDate(data.range.to)}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {data.categories.length ? <CategoryBreakdown categories={data.categories} height={190} /> : <EmptyState title="No expenses in this period" description="Pick a different range or add a transaction." />}
            </CardContent>
          </Card>

          {data.goals?.length > 0 && (
            <Card className="col-span-2 lg:col-span-4">
              <CardHeader>
                <div>
                  <CardTitle>Savings goals</CardTitle>
                  <CardDescription>How close you are to each target</CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => navigate(`${fin.basePath}/goals`)}>
                  All goals <ArrowRight />
                </Button>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-3">
                {data.goals.map((g) => (
                  <button key={g.id} onClick={() => navigate(`${fin.basePath}/goals`)} className="cursor-pointer rounded-lg border border-border bg-background-2/50 p-3.5 text-left transition-colors hover:border-border-strong">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-medium">{g.name}</span>
                      <Badge tone={TRACK[g.track]?.tone}>{TRACK[g.track]?.label}</Badge>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between text-xs">
                      <span className="tnum font-figure text-base font-semibold">{formatINR(g.saved)}</span>
                      <span className="tnum text-muted-foreground">of {formatINR(g.targetAmount)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border">
                      <div className="h-full rounded-full" style={{ width: `${Math.max(2, g.progress * 100)}%`, background: goalColor(g.goalType) }} />
                    </div>
                    <div className="mt-2 text-[11px] text-muted-foreground">{g.targetDate ? `Target ${formatDate(g.targetDate, { withYear: true })}` : 'No deadline'}{g.requiredMonthly ? ` · needs ${formatINR(g.requiredMonthly)}/mo` : ''}</div>
                  </button>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Insights, upcoming, recent */}
          <Card className="col-span-2">
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Lightbulb className="size-4 text-primary" /> Worth knowing
                </CardTitle>
                <CardDescription>Things worth knowing, worked out from your data</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate(`${fin.basePath}/ask`)}>
                Ask FinAura <ArrowRight />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.insights.slice(0, showAllInsights ? 8 : 3).map((i) => {
                const Icon = insightIcon[i.tone] || Info;
                return (
                  <div key={i.id} className="rounded-lg border border-border bg-background-2/50 p-3">
                    <div className="flex items-start gap-2">
                      <Icon className={cn('mt-0.5 size-4 shrink-0', insightTone[i.tone])} />
                      <div>
                        <div className="text-[13px] font-medium leading-snug">{i.title}</div>
                        <div className="mt-1 text-xs leading-relaxed text-muted-foreground">{i.body}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
              {data.insights.length > 3 && (
                <button onClick={() => setShowAllInsights((v) => !v)} className="w-full cursor-pointer rounded-lg py-2 text-center text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                  {showAllInsights ? 'Show fewer' : `Show ${data.insights.length - 3} more`}
                </button>
              )}
            </CardContent>
          </Card>

          <Card className="col-span-2 lg:col-span-1">
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CalendarClock className="size-4 text-muted-foreground" /> Coming up
                </CardTitle>
                <CardDescription>Bills and income in the next 2 weeks</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-3">
              {data.upcoming.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-muted-foreground">Nothing scheduled.</p>
              ) : (
                <ol className="relative space-y-3 border-l border-border pl-4">
                  {data.upcoming.map((u) => (
                    <li key={`${u.sourceId}-${u.date}`} className="relative">
                      <span className="absolute -left-[21px] top-1.5 size-2 rounded-full ring-4 ring-card" style={{ background: u.amount > 0 ? 'var(--chart-income)' : 'var(--chart-expense)' }} />
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[13px] font-medium">{u.title}</span>
                        <span className={cn('tnum shrink-0 text-[13px] font-medium', u.amount > 0 && 'text-positive')}>{formatINR(u.amount, { sign: true })}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(u.date)} · {relativeDays(diffDays(fin.today, u.date))}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card className="col-span-2 lg:col-span-1">
            <CardHeader>
              <div>
                <CardTitle>Recent transactions</CardTitle>
                <CardDescription>Latest recorded activity</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="px-3 pt-2">
              {data.recent.slice(0, 6).map((t) => (
                <CompactTxRow key={t.id} t={t} onClick={() => { setEditing(t); setTxOpen(true); }} />
              ))}
              <Link to={`${fin.basePath}/transactions`} className="mt-2 flex items-center justify-center gap-1 rounded-lg py-2 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                View all transactions <ArrowRight className="size-3.5" />
              </Link>
            </CardContent>
          </Card>
        </div>
      )}
      <TransactionForm open={txOpen} onOpenChange={setTxOpen} initial={editing} />
    </>
  );
}

function GettingStarted({ onAdd }) {
  const fin = useFinance();
  const navigate = useNavigate();
  const [importing, setImporting] = useState(false);
  const steps = [
    { title: 'Set your opening balance', body: 'Tell FinAura what’s in your account today.', to: 'settings' },
    { title: 'Add income and expenses', body: 'Record a few recent transactions.', action: onAdd },
    { title: 'Add recurring payments', body: 'Rent, subscriptions, memberships.', to: 'subscriptions' },
    { title: 'Schedule upcoming events', body: 'Salary, bills and EMIs power your forecast.', to: 'cash-flow' },
  ];
  return (
    <Card>
      <CardContent className="p-6 sm:p-8">
        <Badge tone="primary">Welcome</Badge>
        <h2 className="mt-3 text-xl font-semibold tracking-tight">Let’s set up your financial picture</h2>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">Your dashboard is private to your Google account. Start with a few details and FinAura will build your analytics, forecast and health score.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <button
              key={s.title}
              onClick={() => (s.action ? s.action() : navigate(`${fin.basePath}/${s.to}`))}
              className="cursor-pointer rounded-xl border border-border bg-background-2/60 p-4 text-left transition-colors hover:border-primary/40"
            >
              <div className="tnum text-xs font-medium text-primary">0{i + 1}</div>
              <div className="mt-2 text-sm font-medium">{s.title}</div>
              <div className="mt-1 text-xs text-muted-foreground">{s.body}</div>
            </button>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-5">
          <Button onClick={onAdd}>
            <ArrowLeftRight /> Add first transaction
          </Button>
          <Button
            variant="secondary"
            loading={importing}
            onClick={async () => {
              setImporting(true);
              try {
                await fin.importSample();
              } finally {
                setImporting(false);
              }
            }}
          >
            Start from sample data
          </Button>
          <span className="text-xs text-muted-foreground">Sample data is copied into your private account and can be deleted any time in Settings.</span>
        </div>
      </CardContent>
    </Card>
  );
}
