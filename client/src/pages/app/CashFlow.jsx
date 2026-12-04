import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Area, ComposedChart, CartesianGrid, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, CalendarPlus, ChevronLeft, ChevronRight, CircleCheck, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { dailySeries } from '@shared/engine/analytics.js';
import { addDays, addMonths, endOfMonth, startOfMonth, toDate, formatDate as fmtDate, monthLabel } from '@shared/engine/dates.js';
import { expandScheduled } from '@shared/engine/forecast.js';
import { FREQUENCY_LABEL } from '@shared/engine/recurrence.js';
import { useFinance } from '@/context/FinanceContext';
import { useAsync } from '@/hooks/useAsync';
import { formatDate, formatINR, relativeDays } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, Segmented, Skeleton, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/misc';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { ErrorState, InfoHint, PageHeader } from '@/components/common';
import { Disclosure } from '@/components/guide';
import { ChartTooltip, axisProps, compactINR } from '@/components/charts/ChartTooltip';
import { FlowBars } from '@/components/charts/Charts';
import { EventForm } from '@/components/forms/EventForm';

const kindLabel = { recurring: 'Recurring', income: 'Income', bill: 'Bill', emi: 'EMI', expense: 'Planned', goal: 'Goal saving' };

function HistoryForecastChart({ history, forecast, threshold, height = 300 }) {
  const data = [
    ...history.slice(0, -1).map((h) => ({ label: h.label, date: h.date, actual: h.balance })),
    { label: forecast.days[0].label, date: forecast.days[0].date, actual: history[history.length - 1]?.balance, projected: forecast.days[0].balance, today: true },
    ...forecast.days.slice(1).map((d) => ({ label: d.label, date: d.date, projected: d.balance, items: d.items })),
  ];
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="proj-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-income)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--chart-income)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" {...axisProps} minTickGap={32} />
        <YAxis {...axisProps} tickFormatter={compactINR} width={52} />
        <ReferenceLine y={threshold} stroke="var(--warning)" strokeDasharray="4 4" strokeOpacity={0.55} />
        <ReferenceLine y={0} stroke="var(--negative)" strokeOpacity={0.4} />
        <ReferenceLine x={forecast.days[0].label} stroke="var(--border-strong)" label={{ value: 'Today', position: 'top', fill: 'var(--muted-foreground)', fontSize: 10 }} />
        <Tooltip
          cursor={{ stroke: 'var(--border-strong)' }}
          content={
            <ChartTooltip
              title={(p) => `${formatDate(p.date)}${p.projected != null && !p.today ? ' · projected' : p.today ? ' · today' : ' · recorded'}`}
              rows={(p) => [
                ...(p.actual != null ? [{ label: 'Recorded balance', value: p.actual, color: 'var(--chart-baseline)' }] : []),
                ...(p.projected != null && !p.today ? [{ label: 'Projected balance', value: p.projected, color: 'var(--chart-income)' }] : []),
                ...(p.items || []).slice(0, 3).map((i) => ({ label: i.title, raw: formatINR(i.amount, { sign: true }) })),
              ]}
            />
          }
        />
        <Line animationDuration={650} type="monotone" dataKey="actual" name="Recorded" stroke="var(--chart-baseline)" strokeWidth={2} dot={false} connectNulls={false} />
        <Area animationDuration={650} type="monotone" dataKey="projected" name="Projected" stroke="var(--chart-income)" strokeWidth={2} strokeDasharray="5 4" fill="url(#proj-grad)" connectNulls={false} activeDot={{ r: 4 }} />
        <ReferenceDot x={formatDate(forecast.lowest.date)} y={forecast.lowest.balance} r={5} fill="var(--warning)" stroke="var(--card)" strokeWidth={2} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function MonthCalendar({ items, today, kind }) {
  const [month, setMonth] = useState(startOfMonth(today));
  const start = month;
  const end = endOfMonth(month);
  const firstDow = (toDate(start).getUTCDay() + 6) % 7; // Monday first
  const filtered = items.filter((i) => (kind === 'income' ? i.amount > 0 : i.amount < 0) && i.date >= start && i.date <= end);
  const byDate = new Map();
  for (const i of filtered) byDate.set(i.date, [...(byDate.get(i.date) || []), i]);
  const total = filtered.reduce((a, i) => a + Math.abs(i.amount), 0);
  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = start; d <= end; d = addDays(d, 1)) cells.push(d);
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="text-sm font-medium">{monthLabel(month, true)}</div>
          <div className="text-xs text-muted-foreground">
            {filtered.length} {kind === 'income' ? 'expected credits' : 'scheduled payments'} · {formatINR(total)}
          </div>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon-sm" disabled={month <= startOfMonth(today)} onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month">
            <ChevronLeft />
          </Button>
          <Button variant="ghost" size="icon-sm" disabled={month >= addMonths(startOfMonth(today), 2)} onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month">
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wider text-subtle-foreground">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <div key={d} className="pb-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={`b${i}`} />;
          const list = byDate.get(d) || [];
          const sum = list.reduce((a, x) => a + Math.abs(x.amount), 0);
          const past = d < today;
          return (
            <div
              key={d}
              title={list.map((l) => `${l.title}: ${formatINR(Math.abs(l.amount))}`).join('\n')}
              className={cn('flex aspect-square flex-col justify-between rounded-md border p-1 text-left sm:p-1.5', d === today ? 'border-primary/50' : 'border-border', past && 'opacity-40', list.length && 'bg-background-2')}
            >
              <span className={cn('text-[11px] tnum', d === today ? 'font-semibold text-primary' : 'text-muted-foreground')}>{Number(d.slice(8))}</span>
              {list.length > 0 && (
                <span className={cn('tnum truncate text-[10px] font-medium sm:text-[11px]', kind === 'income' ? 'text-positive' : 'text-foreground')}>
                  <span className="mr-0.5 inline-block size-1.5 rounded-full align-middle" style={{ background: kind === 'income' ? 'var(--chart-income)' : 'var(--chart-expense)' }} />
                  {formatINR(sum, { compact: true })}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function CashFlow() {
  const fin = useFinance();
  const [horizon, setHorizon] = useState(30);
  const [includeDisc, setIncludeDisc] = useState(true);
  const [calKind, setCalKind] = useState('expense');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const { data: fc, error, loading } = useAsync(() => fin.getCashflow({ horizonDays: horizon, includeDiscretionary: includeDisc }), [fin.state, horizon, includeDisc]);

  const history = useMemo(() => dailySeries(fin.state.account.openingBalance, fin.state.transactions, addDays(fin.today, -14), fin.today), [fin.state, fin.today]);
  const calendarItems = useMemo(() => expandScheduled({ recurring: fin.state.recurring, events: fin.state.events, from: startOfMonth(fin.today), to: endOfMonth(addMonths(fin.today, 2)) }), [fin.state, fin.today]);
  const flow = useMemo(() => fc?.days.slice(1).map((d) => ({ ...d, negOutflow: -d.outflow })) || [], [fc]);
  const grouped = useMemo(() => {
    const m = new Map();
    for (const s of fc?.scheduled || []) m.set(s.date, [...(m.get(s.date) || []), s]);
    return [...m.entries()];
  }, [fc]);
  const threshold = fin.state.settings?.lowBalanceThreshold ?? 5000;

  if (error && !fc) return <ErrorState error={error} />;

  return (
    <>
      <PageHeader
        title="Cash flow"
        description="Your expected balance for each day ahead, based on your salary, bills and usual spending."
        guide="cashflow"
        actions={
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <CalendarPlus /> Add income or bill
          </Button>
        }
      />

      {!fc ? (
        <div className="grid gap-4">
          <div className="grid grid-cols-3 gap-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
          <Skeleton className="h-[360px]" />
        </div>
      ) : (
        <div className={cn('space-y-4 transition-opacity', loading && 'opacity-70')}>
          {fc.warnings.length > 0 ? (
            fc.warnings.slice(0, 1).map((w) => (
              <div key={w.from} className={cn('flex items-start gap-3 rounded-xl border p-4 text-[13px]', w.type === 'negative' ? 'border-negative/30 bg-negative/5' : 'border-warning/30 bg-warning/5')}>
                <AlertTriangle className={cn('mt-0.5 size-4 shrink-0', w.type === 'negative' ? 'text-negative' : 'text-warning')} />
                <div>
                  <div className="font-medium">{w.type === 'negative' ? 'Your balance may run out' : 'Money may get tight'}</div>
                  <div className="mt-0.5 text-muted-foreground">{w.message}</div>
                </div>
              </div>
            ))
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-positive/20 bg-positive/5 p-3.5 text-[13px]">
              <CircleCheck className="size-4 shrink-0 text-positive" />
              <span>Looking good: your balance should stay above {formatINR(threshold)} for the next {horizon} days.</span>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="surface rounded-xl p-4">
              <div className="text-xs text-muted-foreground">Today</div>
              <div className="mt-1.5 font-figure text-xl font-semibold">{formatINR(fc.startBalance)}</div>
              <div className="mt-0.5 text-xs text-subtle-foreground">From what you’ve recorded</div>
            </div>
            <div className="surface rounded-xl p-4">
              <div className="text-xs text-muted-foreground">Expected balance</div>
              <dl className="mt-1.5 space-y-1 text-[13px]">
                {[7, 15, 30].map((n) => (
                  <div key={n} className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">In {n} days</dt>
                    <dd className={cn('tnum font-semibold', fc.checkpoints[n] < 0 && 'text-negative')}>{formatINR(fc.checkpoints[n])}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className={cn('surface rounded-xl p-4', fc.lowest.balance < threshold && 'border-warning/40')}>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                Lowest point <InfoHint>The day your balance is expected to be at its lowest in this period.</InfoHint>
              </div>
              <div className={cn('mt-1.5 font-figure text-xl font-semibold', fc.lowest.balance < 0 ? 'text-negative' : fc.lowest.balance < threshold && 'text-warning')}>{formatINR(fc.lowest.balance)}</div>
              <div className="mt-0.5 text-xs text-subtle-foreground">on {formatDate(fc.lowest.date, { withYear: true })}</div>
            </div>
          </div>

          <Tabs defaultValue="forecast">
            <TabsList className="mb-4">
              <TabsTrigger value="forecast">Forecast</TabsTrigger>
              <TabsTrigger value="upcoming">Coming up</TabsTrigger>
              <TabsTrigger value="calendar">Calendar</TabsTrigger>
              <TabsTrigger value="scheduled">Scheduled ({fin.state.events.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="forecast" className="space-y-4">
              <Card>
                <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center">
                  <div>
                    <CardTitle>Your balance, day by day</CardTitle>
                    <CardDescription>Solid line: what happened. Dashed line: what FinAura expects.</CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Segmented value={horizon} onChange={setHorizon} options={[{ value: 30, label: '30 days' }, { value: 60, label: '60 days' }, { value: 90, label: '90 days' }]} />
                  </div>
                </CardHeader>
                <CardContent>
                  <HistoryForecastChart history={history} forecast={fc} threshold={threshold} />
                </CardContent>
              </Card>
              <Disclosure title="Daily money in and out" hint="A bar for each day: income above the line, bills below">
                <div className="mb-1 text-xs text-muted-foreground">
                  In {formatINR(fc.totals.scheduledInflow)} · Out {formatINR(fc.totals.scheduledOutflow)}
                  {includeDisc && ` · Everyday spending ≈ ${formatINR(fc.totals.discretionary)}`}
                </div>
                <FlowBars data={flow} />
              </Disclosure>
              <Disclosure title="How is this estimated?" hint="The assumptions behind the forecast, and a setting to change">
                <label className="mb-4 flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-background-2 px-3 py-2.5 text-[13px]">
                  <span>
                    <span className="block font-medium">Include everyday spending</span>
                    <span className="block text-xs text-muted-foreground">Food, transport, shopping… estimated from your last 90 days ({formatINR(fc.discretionary.daily)}/day).</span>
                  </span>
                  <Switch checked={includeDisc} onCheckedChange={setIncludeDisc} aria-label="Include everyday spending estimate" />
                </label>
                <div className="mb-3 rounded-lg border border-border bg-background-2 p-3 font-mono text-[11.5px] leading-relaxed text-muted-foreground">
                  projected(day) = balance today
                  <br />+ scheduled income ≤ day
                  <br />− bills, EMIs, recurring ≤ day
                  <br />− everyday spend × days
                </div>
                <ul className="space-y-2 text-[12.5px] leading-relaxed text-muted-foreground">
                  {fc.assumptions.map((a) => (
                    <li key={a} className="flex gap-2">
                      <span className="mt-1.5 size-1 shrink-0 rounded-full bg-subtle-foreground" />
                      {a}
                    </li>
                  ))}
                </ul>
              </Disclosure>
            </TabsContent>

            <TabsContent value="upcoming">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Coming up</CardTitle>
                    <CardDescription>Bills and income expected in the next {horizon} days</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="pt-3">
                {grouped.length === 0 ? (
                  <p className="py-6 text-center text-[13px] text-muted-foreground">Nothing scheduled. Add expected income, bills or EMIs to sharpen the forecast.</p>
                ) : (
                  <ol className="space-y-4">
                    {grouped.map(([date, list]) => {
                      const day = fc.days.find((d) => d.date === date);
                      return (
                        <li key={date} className="grid grid-cols-[64px_1fr] gap-3">
                          <div className="pt-0.5 text-right">
                            <div className="text-[13px] font-medium">{formatDate(date)}</div>
                            <div className="text-[11px] text-subtle-foreground">{relativeDays(Math.round((toDate(date) - toDate(fin.today)) / 864e5))}</div>
                          </div>
                          <div className="space-y-1.5 border-l border-border pl-3">
                            {list.map((s) => (
                              <div key={`${s.sourceId}-${s.date}`} className="flex items-center justify-between gap-3 rounded-lg bg-background-2/60 px-3 py-2">
                                <div className="min-w-0">
                                  <div className="truncate text-[13px] font-medium">{s.title}</div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {kindLabel[s.kind]} · {FREQUENCY_LABEL[s.frequency] || 'One-time'}
                                  </div>
                                </div>
                                <span className={cn('tnum shrink-0 text-[13px] font-medium', s.amount > 0 ? 'text-positive' : '')}>{formatINR(s.amount, { sign: true })}</span>
                              </div>
                            ))}
                            {day && <div className={cn('pl-1 text-[11px]', day.balance < 0 ? 'text-negative' : 'text-subtle-foreground')}>Projected balance after: {formatINR(day.balance)}</div>}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="calendar">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Calendar</CardTitle>
                    <CardDescription>Which days money goes out or comes in</CardDescription>
                  </div>
                  <Segmented value={calKind} onChange={setCalKind} options={[{ value: 'expense', label: 'Money out' }, { value: 'income', label: 'Money in' }]} />
                </CardHeader>
                <CardContent className="max-w-xl">
                  <MonthCalendar items={calendarItems} today={fin.today} kind={calKind} />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="scheduled">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Scheduled income and bills</CardTitle>
                    <CardDescription>Salary, bills, EMIs and planned expenses that FinAura expects. Add your salary first.</CardDescription>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => { setEditing(null); setFormOpen(true); }}>
                    <CalendarPlus /> Add
                  </Button>
                </CardHeader>
                <CardContent className="px-3">
                {fin.state.events.length === 0 ? (
                  <p className="py-6 text-center text-[13px] text-muted-foreground">No events yet — add your salary first so the forecast knows when money comes in.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {fin.state.events.map((e) => (
                      <li key={e.id} className="flex items-center gap-3 px-2 py-2.5">
                        <Badge tone={e.eventType === 'income' ? 'positive' : e.eventType === 'emi' ? 'info' : 'neutral'} className="w-16 justify-center">
                          {kindLabel[e.eventType]}
                        </Badge>
                        <div className="min-w-0 flex-1">
                          <div className={cn('truncate text-[13px] font-medium', e.status !== 'scheduled' && 'text-muted-foreground line-through')}>{e.title}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {e.recurrence === 'none' ? formatDate(e.date, { withYear: true }) : `${FREQUENCY_LABEL[e.recurrence]} from ${fmtDate(e.date)}${e.endDate ? ` until ${fmtDate(e.endDate, { withYear: true })}` : ''}`}
                            {e.status !== 'scheduled' && ` · ${e.status}`}
                          </div>
                        </div>
                        <span className={cn('tnum text-[13px] font-medium', e.eventType === 'income' && 'text-positive')}>{formatINR(e.eventType === 'income' ? e.amount : -e.amount, { sign: true })}</span>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${e.title}`}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuItem onSelect={() => { setEditing(e); setFormOpen(true); }}>
                              <Pencil /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem destructive onSelect={() => setDeleting(e)}>
                              <Trash2 /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </li>
                    ))}
                  </ul>
                )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      )}

      <EventForm open={formOpen} onOpenChange={setFormOpen} initial={editing} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.title}”?`}
        description="It will be removed from your forecast. This can’t be undone."
        confirmLabel="Delete"
        onConfirm={async () => {
          try {
            await fin.deleteEvent(deleting.id);
            toast.success('Event deleted');
            setDeleting(null);
          } catch (e) {
            toast.error(e.message);
          }
        }}
      />
    </>
  );
}
