import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { Area, ComposedChart, CartesianGrid, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Archive, ArchiveRestore, CalendarClock, CircleCheck, FlaskConical, MoreHorizontal, Pencil, PiggyBank, Plus, ShieldCheck, Target, Trash2, TrendingUp, Wallet } from 'lucide-react';
import { GOAL_TYPES, describeGoal } from '@shared/engine/goals.js';
import { addMonths, monthLabel, startOfMonth } from '@shared/engine/dates.js';
import { useFinance } from '@/context/FinanceContext';
import { useAsync } from '@/hooks/useAsync';
import { formatDate, formatINR, formatPct } from '@/lib/format';
import { goalColor } from '@/lib/charts';
import { TRACK } from '@/lib/goals';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge, Skeleton } from '@/components/ui/misc';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown';
import { EmptyState, ErrorState, InfoHint, PageHeader } from '@/components/common';
import { ChartTooltip, axisProps, compactINR } from '@/components/charts/ChartTooltip';
import { ContributionForm, GoalForm } from '@/components/forms/GoalForms';

function ProgressBar({ value, color, className }) {
  return (
    <div className={cn('h-2 overflow-hidden rounded-full bg-border', className)} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.max(value > 0 ? 2 : 0, value * 100)}%` }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} />
    </div>
  );
}

function AffordabilityLine({ goal }) {
  const a = goal.affordability;
  if (!a || goal.achieved) return null;
  if (a.monthlyNeeded <= 0) return null;
  return a.fits ? (
    <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
      <ShieldCheck className="mt-px size-3.5 shrink-0 text-positive" />
      <span>
        {formatINR(a.monthlyNeeded)}/month fits your cash flow. Lowest projected balance {formatINR(a.lowestWithPlan.balance)}.
      </span>
    </div>
  ) : (
    <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
      <AlertTriangle className="mt-px size-3.5 shrink-0 text-warning" />
      <span>
        {formatINR(a.monthlyNeeded)}/month doesn’t fit your cash flow{a.goesNegative ? ' (balance would go negative)' : ''}. You can spare about <b className="font-medium text-foreground">{formatINR(a.maxAffordableMonthly)}/month</b>.
      </span>
    </div>
  );
}

function GoalCard({ goal, onOpen, onContribute, menu }) {
  const color = goalColor(goal.goalType);
  const t = TRACK[goal.track] || TRACK.in_progress;
  return (
    <Card className="flex flex-col">
      <button onClick={onOpen} className="flex-1 cursor-pointer p-5 pb-3 text-left" aria-label={`Open ${goal.name}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in oklab, ${color} 16%, transparent)`, color }}>
              <Target className="size-4" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[14px] font-medium">{goal.name}</div>
              <div className="text-xs text-muted-foreground">{GOAL_TYPES[goal.goalType] || 'Goal'}</div>
            </div>
          </div>
          <Badge tone={t.tone}>{t.label}</Badge>
        </div>
        <div className="mt-4 flex items-baseline justify-between gap-2">
          <span className="font-figure text-xl font-semibold">{formatINR(goal.saved)}</span>
          <span className="tnum text-xs text-muted-foreground">
            of {formatINR(goal.targetAmount)} · {formatPct(goal.progress)}
          </span>
        </div>
        <ProgressBar value={goal.progress} color={color} className="mt-2" />
        <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
          <div>
            <dt className="text-subtle-foreground">Target date</dt>
            <dd className="mt-0.5 font-medium">{goal.targetDate ? formatDate(goal.targetDate, { withYear: true }) : 'No deadline'}</dd>
          </div>
          <div>
            <dt className="text-subtle-foreground">{goal.achieved ? 'Completed' : 'Expected finish'}</dt>
            <dd className={cn('mt-0.5 font-medium', goal.monthsLate > 0 && 'text-warning')}>
              {goal.projectedDate ? formatDate(goal.projectedDate, { withYear: true }) : '—'}
              {goal.monthsLate > 0 && ` (+${goal.monthsLate} mo)`}
            </dd>
          </div>
          {!goal.achieved && (
            <>
              <div>
                <dt className="text-subtle-foreground">Needs</dt>
                <dd className="tnum mt-0.5 font-medium">{goal.requiredMonthly != null ? `${formatINR(goal.requiredMonthly)}/mo` : '—'}</dd>
              </div>
              <div>
                <dt className="text-subtle-foreground">{goal.paceSource === 'plan' ? 'Your plan' : 'Recent pace'}</dt>
                <dd className={cn('tnum mt-0.5 font-medium', goal.requiredMonthly != null && goal.pace < goal.requiredMonthly && 'text-warning')}>{goal.pace > 0 ? `${formatINR(goal.pace)}/mo` : 'Nothing yet'}</dd>
              </div>
            </>
          )}
        </dl>
      </button>
      <div className="mt-auto space-y-3 border-t border-border px-5 py-3.5">
        <AffordabilityLine goal={goal} />
        <div className="flex items-center gap-2">
          {!goal.achieved && goal.status !== 'archived' && (
            <Button size="sm" className="flex-1" onClick={onContribute}>
              <Plus /> Add money
            </Button>
          )}
          {goal.achieved && (
            <span className="flex flex-1 items-center gap-1.5 text-[13px] text-positive">
              <CircleCheck className="size-4" /> Goal reached
            </span>
          )}
          {menu}
        </div>
      </div>
    </Card>
  );
}

function GoalChart({ goal, today }) {
  const data = useMemo(() => {
    const start = startOfMonth(goal.contributions[0]?.date || today);
    const end = goal.targetDate && goal.targetDate > today ? goal.targetDate : goal.projectedDate && goal.projectedDate > today ? goal.projectedDate : addMonths(today, 6);
    const rows = [];
    let running = Number(goal.initialAmount || 0);
    let projected = null;
    for (let m = start, guard = 0; m <= end && guard < 60; m = addMonths(m, 1), guard++) {
      const monthEnd = addMonths(m, 1);
      const isPast = m <= today;
      if (isPast) {
        running += goal.contributions.filter((c) => c.date >= m && c.date < monthEnd).reduce((a, c) => a + c.amount, 0);
      }
      if (!isPast || monthEnd > today) projected = projected == null ? goal.saved : Math.min(goal.targetAmount, projected + (m > today ? goal.pace : 0));
      rows.push({ label: monthLabel(m.slice(0, 7)), month: m, saved: isPast ? Math.round(running) : null, projected: projected != null ? Math.round(projected) : null });
    }
    return rows;
  }, [goal, today]);
  const color = goalColor(goal.goalType);
  return (
    <ResponsiveContainer width="100%" height={200}>
      <ComposedChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="goal-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" {...axisProps} minTickGap={20} />
        <YAxis {...axisProps} tickFormatter={compactINR} width={48} domain={[0, (max) => Math.max(max, goal.targetAmount)]} />
        <ReferenceLine y={goal.targetAmount} stroke="var(--positive)" strokeDasharray="4 4" strokeOpacity={0.6} label={{ value: 'Target', position: 'insideTopLeft', fill: 'var(--positive)', fontSize: 10 }} />
        <Tooltip content={<ChartTooltip rows={(p) => [...(p.saved != null ? [{ label: 'Saved', value: p.saved, color }] : []), ...(p.projected != null ? [{ label: 'Projected', value: p.projected }] : [])]} />} />
        <Area type="monotone" dataKey="saved" name="Saved" stroke={color} strokeWidth={2} fill="url(#goal-grad)" connectNulls={false} animationDuration={650} />
        <Line type="monotone" dataKey="projected" name="Projected" stroke={color} strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls={false} animationDuration={650} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export default function Goals() {
  const fin = useFinance();
  const navigate = useNavigate();
  const { data, error, loading } = useAsync(() => fin.getGoals(), [fin.state]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [contribGoal, setContribGoal] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [removingTx, setRemovingTx] = useState(null);

  const goals = data?.goals || [];
  const active = goals.filter((g) => g.status !== 'archived');
  const archived = goals.filter((g) => g.status === 'archived');
  const detail = goals.find((g) => g.id === detailId) || null;
  const open = active.filter((g) => !g.achieved && g.affordability);
  const room = open.length ? Math.min(...open.map((g) => g.affordability.maxAffordableMonthly)) : null;
  const t = data?.totals;
  const shortfall = t ? Math.max(0, t.monthlyRequired - t.monthlyPlanned) : 0;

  // The forecast already includes each goal's own monthly plan, so simulate only the extra needed on top of it.
  const simulate = (g) => {
    const planned = Number(g.plan?.amount) || 0;
    const extra = Math.round(Math.max(0, (g.requiredMonthly || 0) - planned));
    const amount = extra > 0 ? extra : Math.round(g.requiredMonthly || planned || 1000);
    const name = planned > 0 && extra > 0 ? `Save ${formatINR(extra)} more for ${g.name}` : `Save for ${g.name}`;
    navigate(`${fin.basePath}/what-if?save=${amount}&name=${encodeURIComponent(name)}`);
  };
  const setArchived = async (g, archive) => {
    try {
      await fin.updateGoal(g.id, { status: archive ? 'archived' : 'active' });
      toast.success(archive ? `${g.name} archived` : `${g.name} restored`);
    } catch (e) {
      toast.error(e.message);
    }
  };

  const menuFor = (g) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`More actions for ${g.name}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => { setEditing(g); setFormOpen(true); }}>
          <Pencil /> Edit goal
        </DropdownMenuItem>
        {!g.achieved && (
          <DropdownMenuItem onSelect={() => simulate(g)}>
            <FlaskConical /> Simulate in What-If Lab
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => setArchived(g, g.status !== 'archived')}>
          {g.status === 'archived' ? <ArchiveRestore /> : <Archive />} {g.status === 'archived' ? 'Restore' : 'Archive'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={() => setDeleting(g)}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (error && !data) return <ErrorState error={error} />;

  return (
    <>
      <PageHeader
        title="Savings goals"
        description="Set a target, save towards it, and see whether your real cash flow can get you there on time."
        actions={
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus /> New goal
          </Button>
        }
      />

      {!data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}
        </div>
      ) : active.length === 0 && archived.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="No savings goals yet"
          description="An emergency fund, a trip, a laptop. Create a goal and FinAura will tell you how much to save each month and whether your cash flow can handle it."
          action={<Button onClick={() => setFormOpen(true)}><Plus /> Create your first goal</Button>}
        />
      ) : (
        <div className={cn('space-y-4 transition-opacity', loading && 'opacity-70')}>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="surface col-span-2 rounded-xl p-4 sm:p-5">
              <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                <PiggyBank className="size-3.5" /> Saved across goals
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-figure text-[26px] font-semibold">{formatINR(t.saved)}</span>
                <span className="tnum text-sm text-muted-foreground">of {formatINR(t.target)}</span>
              </div>
              <ProgressBar value={t.target ? t.saved / t.target : 0} color="var(--chart-income)" className="mt-3" />
              <div className="mt-2 text-xs text-muted-foreground">
                {t.onTrack} on track · {t.needsAttention} need attention · {t.achieved} achieved
              </div>
            </div>
            <div className="surface rounded-xl p-4 sm:p-5">
              <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                <CalendarClock className="size-3.5" /> Monthly: plan vs needed
              </div>
              <div className="mt-2 font-figure text-[19px] font-semibold sm:text-[22px]">{formatINR(t.monthlyPlanned)}</div>
              <div className={cn('mt-1 text-xs', shortfall > 0 ? 'text-warning' : 'text-muted-foreground')}>{shortfall > 0 ? `${formatINR(shortfall)} short of the ${formatINR(t.monthlyRequired)} needed` : `Covers the ${formatINR(t.monthlyRequired)} needed`}</div>
            </div>
            <div className="surface rounded-xl p-4 sm:p-5">
              <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                <Wallet className="size-3.5" /> Room in your cash flow
                <InfoHint>The most you could add to your goals each month, on top of your current plans, without your projected balance dropping below your {formatINR(fin.state.settings?.lowBalanceThreshold ?? 5000)} comfort threshold.</InfoHint>
              </div>
              <div className="mt-2 font-figure text-[19px] font-semibold sm:text-[22px]">{room != null ? `${formatINR(room)}/mo` : '—'}</div>
              <div className="mt-1 text-xs text-muted-foreground">Based on your forecast</div>
            </div>
          </div>

          {shortfall > 0 && room != null && room < shortfall && (
            <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 p-4 text-[13px]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
              <div>
                <div className="font-medium">Your goals compete for the same money</div>
                <div className="mt-0.5 text-muted-foreground">
                  Hitting every deadline needs {formatINR(shortfall)} more per month than you plan, but your cash flow only has about {formatINR(room)}/month to spare. Consider extending a deadline, lowering a target, or freeing money (the What-If Lab can test cancelling a subscription).
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {active.map((g) => (
              <GoalCard key={g.id} goal={g} onOpen={() => setDetailId(g.id)} onContribute={() => setContribGoal(g)} menu={menuFor(g)} />
            ))}
          </div>

          {archived.length > 0 && (
            <details className="rounded-xl border border-border p-4">
              <summary className="cursor-pointer text-[13px] font-medium text-muted-foreground">Archived goals ({archived.length})</summary>
              <ul className="mt-3 divide-y divide-border">
                {archived.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                    <span>
                      {g.name} <span className="text-muted-foreground">· {formatINR(g.saved)} of {formatINR(g.targetAmount)}</span>
                    </span>
                    {menuFor(g)}
                  </li>
                ))}
              </ul>
            </details>
          )}

          <p className="flex items-center gap-1.5 text-xs text-subtle-foreground">
            <TrendingUp className="size-3.5" /> Money added to a goal is recorded as a Savings transfer: it lowers your account balance, but counts as saving (not spending) in your savings rate.
          </p>
        </div>
      )}

      {/* Detail side panel */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetailId(null)}>
        {detail && (
          <DialogContent side="right" title={detail.name} description={`${GOAL_TYPES[detail.goalType] || 'Goal'} · ${TRACK[detail.track]?.label}`}>
            <div className="space-y-5 p-5">
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="font-figure text-2xl font-semibold">{formatINR(detail.saved)}</span>
                  <span className="tnum text-sm text-muted-foreground">of {formatINR(detail.targetAmount)}</span>
                </div>
                <ProgressBar value={detail.progress} color={goalColor(detail.goalType)} className="mt-2" />
              </div>
              <p className="rounded-lg border border-border bg-background-2 p-3 text-[13px] leading-relaxed text-muted-foreground">{describeGoal(detail)}</p>
              <GoalChart goal={detail} today={fin.today} />
              {detail.affordability && !detail.achieved && (
                <div className="rounded-lg border border-border p-3.5 text-[13px]">
                  <div className="mb-2 font-medium">Cash-flow check</div>
                  <dl className="space-y-1.5 text-xs">
                    <div className="flex justify-between"><dt className="text-muted-foreground">Monthly amount tested</dt><dd className="tnum">{formatINR(detail.affordability.monthlyNeeded)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Lowest projected balance</dt><dd className={cn('tnum', detail.affordability.lowestWithPlan.balance < detail.affordability.threshold && 'text-negative')}>{formatINR(detail.affordability.lowestWithPlan.balance)} · {formatDate(detail.affordability.lowestWithPlan.date)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Most you can spare</dt><dd className="tnum">{formatINR(detail.affordability.maxAffordableMonthly)}/mo</dd></div>
                  </dl>
                  <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={() => simulate(detail)}>
                    <FlaskConical /> Explore in What-If Lab
                  </Button>
                </div>
              )}
              <div>
                <div className="mb-2 text-xs font-medium uppercase tracking-wider text-subtle-foreground">Contributions</div>
                {detail.initialAmount > 0 && <div className="mb-1 flex justify-between px-1 text-[13px] text-muted-foreground"><span>Saved before tracking</span><span className="tnum">{formatINR(detail.initialAmount)}</span></div>}
                {detail.contributions.length === 0 ? (
                  <p className="text-[13px] text-muted-foreground">No contributions recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {[...detail.contributions].reverse().map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2 text-[13px]">
                        <span className="text-muted-foreground">{formatDate(c.date, { withYear: true })}{c.notes ? ` · ${c.notes}` : ''}</span>
                        <span className="flex items-center gap-1">
                          <span className="tnum font-medium">{formatINR(c.amount)}</span>
                          <Button variant="ghost" size="icon-sm" aria-label="Remove contribution" onClick={() => setRemovingTx(c)}>
                            <Trash2 />
                          </Button>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {detail.notes && <p className="text-[13px] text-muted-foreground">{detail.notes}</p>}
              <div className="grid grid-cols-2 gap-2">
                {!detail.achieved && detail.status !== 'archived' && (
                  <Button onClick={() => setContribGoal(detail)}>
                    <Plus /> Add money
                  </Button>
                )}
                <Button variant="outline" onClick={() => { setEditing(detail); setDetailId(null); setFormOpen(true); }}>
                  <Pencil /> Edit
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

      <GoalForm open={formOpen} onOpenChange={setFormOpen} initial={editing} />
      <ContributionForm open={!!contribGoal} onOpenChange={(o) => !o && setContribGoal(null)} goal={contribGoal} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete “${deleting?.name}”?`}
        description="The goal will be removed. Money you already moved stays recorded as Savings transfers in your transactions. This can’t be undone."
        confirmLabel="Delete goal"
        onConfirm={async () => {
          try {
            await fin.deleteGoal(deleting.id);
            if (detailId === deleting.id) setDetailId(null);
            setDeleting(null);
            toast.success('Goal deleted');
          } catch (e) {
            toast.error(e.message);
          }
        }}
      />
      <ConfirmDialog
        open={!!removingTx}
        onOpenChange={(o) => !o && setRemovingTx(null)}
        title="Remove this contribution?"
        description={removingTx ? `${formatINR(removingTx.amount)} on ${formatDate(removingTx.date, { withYear: true })} will be deleted from your transactions and from this goal’s progress.` : ''}
        confirmLabel="Remove"
        onConfirm={async () => {
          try {
            await fin.deleteTransaction(removingTx.id);
            setRemovingTx(null);
            toast.success('Contribution removed');
          } catch (e) {
            toast.error(e.message);
          }
        }}
      />
    </>
  );
}
