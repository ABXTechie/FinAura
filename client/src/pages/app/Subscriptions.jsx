import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AlertTriangle, CalendarDays, Copy, FlaskConical, Pause, Pencil, Play, Plus, Repeat, Trash2, TrendingUp } from 'lucide-react';
import { matchesPayee } from '@shared/engine/recurring.js';
import { FREQUENCY_LABEL } from '@shared/engine/recurrence.js';
import { useFinance } from '@/context/FinanceContext';
import { useAsync } from '@/hooks/useAsync';
import { formatDate, formatINR, formatPct, relativeDays } from '@/lib/format';
import { categoryColor } from '@/lib/charts';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, Segmented, Skeleton, Tooltip } from '@/components/ui/misc';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { EmptyState, ErrorState, PageHeader, StatTile } from '@/components/common';
import { RecurringForm } from '@/components/forms/RecurringForm';

const statusTone = { active: 'positive', paused: 'warning', cancelled: 'neutral' };

function RenewalTimeline({ upcoming, today }) {
  const days = 30;
  const byDay = new Map();
  for (const u of upcoming) {
    const d = u.daysUntil;
    if (!byDay.has(d)) byDay.set(d, []);
    byDay.get(d).push(u);
  }
  return (
    <div className="relative pb-2 pt-8">
      <div className="absolute left-0 right-0 top-[52px] h-px bg-border-strong" />
      <div className="relative h-20">
        {[...byDay.entries()].map(([d, items], idx, arr) => {
          const crowded = idx > 0 && d - arr[idx - 1][0] < 3 && idx % 2 === 1;
          const total = items.reduce((a, i) => a + i.amount, 0);
          const left = `${(d / days) * 100}%`;
          return (
            <Tooltip
              key={d}
              content={
                <div>
                  <div className="mb-1 font-medium">
                    {formatDate(items[0].date)} · {relativeDays(d)}
                  </div>
                  {items.map((i) => (
                    <div key={i.id} className="flex justify-between gap-4">
                      <span>{i.name}</span>
                      <span className="tnum">{formatINR(i.amount)}</span>
                    </div>
                  ))}
                </div>
              }
            >
              <button className={cn("group absolute -translate-x-1/2 cursor-pointer text-center flex flex-col items-center", crowded ? "top-[18px]" : "top-0")} style={{ left }} aria-label={`${items.length} payments on ${formatDate(items[0].date)}`}>
                <div className={cn("tnum whitespace-nowrap text-[11px] font-medium text-muted-foreground group-hover:text-foreground", crowded ? "order-last mt-1.5" : "mb-1.5")}>{formatINR(total, { compact: total >= 10000 })}</div>
                <span className="mx-auto block rounded-full ring-4 ring-card transition-transform group-hover:scale-125" style={{ width: Math.min(16, 8 + items.length * 2), height: Math.min(16, 8 + items.length * 2), background: categoryColor(items[0].category) }} />
              </button>
            </Tooltip>
          );
        })}
      </div>
      <div className="flex justify-between text-[11px] text-subtle-foreground">
        <span>Today · {formatDate(today)}</span>
        <span>+15 days</span>
        <span>+30 days</span>
      </div>
    </div>
  );
}

export default function Subscriptions() {
  const fin = useFinance();
  const navigate = useNavigate();
  const { data, error, loading } = useAsync(() => fin.getRecurringSummary(), [fin.state]);
  const [filter, setFilter] = useState('active');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const items = useMemo(() => (data?.items || []).filter((i) => filter === 'all' || (i.status || 'active') === filter).sort((a, b) => b.monthlyCost - a.monthlyCost), [data, filter]);
  const history = useMemo(() => (detail ? fin.state.transactions.filter((t) => t.type === 'expense' && t.category === detail.category && matchesPayee(detail.name, t.merchant)).slice(0, 12) : []), [detail, fin.state.transactions]);
  const flagged = useMemo(() => new Set([...(data?.duplicates || []).flatMap((d) => d.ids), ...(data?.priceChanges || []).filter((p) => p.change > 0).map((p) => p.id)]), [data]);

  const setStatus = async (item, status) => {
    try {
      await fin.updateRecurring(item.id, { status });
      toast.success(`${item.name} ${status === 'active' ? 'resumed' : status}`);
      setDetail(null);
    } catch (e) {
      toast.error(e.message);
    }
  };

  if (error && !data) return <ErrorState error={error} />;

  return (
    <>
      <PageHeader
        title="Subscriptions & recurring payments"
        description="Everything that repeats — what it costs you per month and per year, and what renews next. Added manually; FinAura never connects to your bank."
        actions={
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus /> Add recurring payment
          </Button>
        }
      />
      {!data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
          <Skeleton className="h-48 sm:col-span-2 lg:col-span-4" />
        </div>
      ) : (
        <div className={cn('space-y-4 transition-opacity', loading && 'opacity-70')}>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatTile label="Monthly recurring cost" icon={Repeat} value={formatINR(data.monthlyTotal)} hint="Weekly ×52/12, quarterly ÷3, yearly ÷12." />
            <StatTile label="Estimated yearly cost" icon={CalendarDays} value={formatINR(data.yearlyTotal)}>
              <div className="mt-2 text-xs text-muted-foreground">Subscriptions alone: {formatINR(data.subscriptions.yearly)}</div>
            </StatTile>
            <StatTile label="Active payments" value={data.activeCount}>
              <div className="mt-2 text-xs text-muted-foreground">{data.subscriptions.count} subscriptions</div>
            </StatTile>
            <StatTile label="Due in next 30 days" value={formatINR(data.upcomingTotal)}>
              <div className="mt-2 text-xs text-muted-foreground">{data.upcoming.length} renewals</div>
            </StatTile>
          </div>

          {(data.duplicates.length > 0 || data.priceChanges.length > 0) && (
            <div className="grid gap-3 md:grid-cols-2">
              {data.duplicates.map((d) => (
                <div key={d.ids.join()} className="flex gap-3 rounded-xl border border-warning/25 bg-warning/5 p-4">
                  <Copy className="mt-0.5 size-4 shrink-0 text-warning" />
                  <div className="text-[13px]">
                    <div className="font-medium">Possible overlapping subscriptions</div>
                    <div className="mt-0.5 text-muted-foreground">
                      {d.reason}. Together they cost {formatINR(d.monthlyCost)}/month.
                    </div>
                  </div>
                </div>
              ))}
              {data.priceChanges.map((p) => (
                <div key={p.id} className={cn('flex gap-3 rounded-xl border p-4', p.change > 0 ? 'border-negative/25 bg-negative/5' : 'border-positive/25 bg-positive/5')}>
                  <TrendingUp className={cn('mt-0.5 size-4 shrink-0', p.change > 0 ? 'text-negative' : 'rotate-180 text-positive')} />
                  <div className="text-[13px]">
                    <div className="font-medium">
                      {p.name} price {p.change > 0 ? 'increased' : 'decreased'} {p.changePct != null && `${formatPct(Math.abs(p.changePct))}`}
                    </div>
                    <div className="mt-0.5 text-muted-foreground">
                      {formatINR(p.previous)} → {formatINR(p.current)}
                      {p.changedOn && ` since ${formatDate(p.changedOn)}`} · {formatINR(p.yearlyImpact, { sign: true })} a year. Based on {p.payments} recorded payments.
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Upcoming renewals</CardTitle>
                <CardDescription>Next 30 days · hover a point for details</CardDescription>
              </div>
            </CardHeader>
            <CardContent>{data.upcoming.length ? <RenewalTimeline upcoming={data.upcoming} today={fin.today} /> : <p className="py-6 text-center text-[13px] text-muted-foreground">No renewals in the next 30 days.</p>}</CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented value={filter} onChange={setFilter} options={[{ value: 'active', label: 'Active' }, { value: 'paused', label: 'Paused' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'all', label: 'All' }]} />
            <span className="text-xs text-muted-foreground">Sorted by monthly cost</span>
          </div>

          {items.length === 0 ? (
            <EmptyState icon={Repeat} title={filter === 'active' ? 'No active recurring payments' : `No ${filter} payments`} description="Add rent, subscriptions or memberships to see your fixed costs and upcoming renewals." action={<Button onClick={() => setFormOpen(true)}><Plus /> Add recurring payment</Button>} />
          ) : (
            <Card className="divide-y divide-border overflow-hidden">
              {items.map((i) => {
                const share = data.monthlyTotal ? i.monthlyCost / data.monthlyTotal : 0;
                return (
                  <button key={i.id} onClick={() => setDetail(i)} className="flex w-full cursor-pointer items-center gap-4 px-4 py-3.5 text-left hover:bg-accent/50">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg text-sm font-semibold" style={{ background: `color-mix(in oklab, ${categoryColor(i.category)} 16%, transparent)`, color: categoryColor(i.category) }}>
                      {i.name[0]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[13.5px] font-medium">{i.name}</span>
                        {flagged.has(i.id) && <AlertTriangle className="size-3.5 shrink-0 text-warning" aria-label="Has an alert" />}
                        {(i.status || 'active') !== 'active' && <Badge tone={statusTone[i.status]}>{i.status}</Badge>}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {FREQUENCY_LABEL[i.frequency]} · {i.category}
                        {i.effectiveNextDate && ` · next ${formatDate(i.effectiveNextDate)} (${relativeDays(i.daysUntil).toLowerCase()})`}
                      </span>
                    </span>
                    <span className="hidden w-32 sm:block">
                      <span className="block h-1 overflow-hidden rounded-full bg-border">
                        <span className="block h-full rounded-full bg-primary/70" style={{ width: `${Math.max(2, share * 100)}%` }} />
                      </span>
                      <span className="mt-1 block text-right text-[11px] text-subtle-foreground">{formatPct(share)} of recurring</span>
                    </span>
                    <span className="w-28 text-right">
                      <span className="tnum block text-[13.5px] font-medium">{formatINR(i.amount)}</span>
                      <span className="tnum block text-[11px] text-muted-foreground">{formatINR(i.yearlyCost)}/yr</span>
                    </span>
                  </button>
                );
              })}
            </Card>
          )}
        </div>
      )}

      {/* Detail side panel */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        {detail && (
          <DialogContent side="right" title={detail.name} description={`${FREQUENCY_LABEL[detail.frequency]} · ${detail.category}`}>
            <div className="space-y-5 p-5">
              <div className="grid grid-cols-2 gap-3">
                {[
                  ['Amount', formatINR(detail.amount, { decimals: detail.amount % 1 ? 2 : 0 })],
                  ['Next billing', detail.effectiveNextDate ? formatDate(detail.effectiveNextDate, { withYear: true }) : '—'],
                  ['Per month', formatINR(detail.monthlyCost)],
                  ['Per year', formatINR(detail.yearlyCost)],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-border bg-background-2 p-3">
                    <div className="text-xs text-muted-foreground">{k}</div>
                    <div className="tnum mt-1 text-sm font-medium">{v}</div>
                  </div>
                ))}
              </div>
              {detail.notes && <p className="rounded-lg border border-border p-3 text-[13px] text-muted-foreground">{detail.notes}</p>}
              <div>
                <div className="mb-2 text-xs font-medium uppercase tracking-wider text-subtle-foreground">Payment history</div>
                {history.length === 0 ? (
                  <p className="text-[13px] text-muted-foreground">No matching transactions recorded yet. Record payments with the same name to track price changes.</p>
                ) : (
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {history.map((h) => (
                      <li key={h.id} className="flex justify-between px-3 py-2 text-[13px]">
                        <span className="text-muted-foreground">{formatDate(h.date, { withYear: true })}</span>
                        <span className={cn('tnum font-medium', h.amount !== detail.amount && 'text-warning')}>{formatINR(h.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="grid gap-2">
                <Button variant="secondary" onClick={() => navigate(`${fin.basePath}/what-if?cancel=${encodeURIComponent(detail.id)}`)}>
                  <FlaskConical /> Simulate cancelling it
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => { setEditing(detail); setDetail(null); setFormOpen(true); }}>
                    <Pencil /> Edit
                  </Button>
                  {(detail.status || 'active') === 'active' ? (
                    <Button variant="outline" onClick={() => setStatus(detail, 'paused')}>
                      <Pause /> Pause
                    </Button>
                  ) : (
                    <Button variant="outline" onClick={() => setStatus(detail, 'active')}>
                      <Play /> Resume
                    </Button>
                  )}
                </div>
                {(detail.status || 'active') !== 'cancelled' && (
                  <Button variant="ghost" onClick={() => setStatus(detail, 'cancelled')}>
                    Mark as cancelled
                  </Button>
                )}
                <Button variant="destructive" onClick={() => { setDeleting(detail); setDetail(null); }}>
                  <Trash2 /> Delete
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

      <RecurringForm open={formOpen} onOpenChange={setFormOpen} initial={editing} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="It will be removed from your forecasts and recurring totals. Past transactions are kept. This can’t be undone."
        confirmLabel="Delete"
        onConfirm={async () => {
          try {
            await fin.deleteRecurring(deleting.id);
            toast.success('Recurring payment deleted');
            setDeleting(null);
          } catch (e) {
            toast.error(e.message);
          }
        }}
      />
    </>
  );
}
