import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { GOAL_TYPES, evaluateGoal } from '@shared/engine/goals.js';
import { addMonths } from '@shared/engine/dates.js';
import { useFinance } from '@/context/FinanceContext';
import { formatDate, formatINR } from '@/lib/format';
import { uid } from '@/lib/utils';
import { Dialog, DialogContent } from '../ui/dialog';
import { Button } from '../ui/button';
import { Field, Input, Textarea } from '../ui/input';
import { Select } from '../ui/select';
import { Switch } from '../ui/misc';
import { AmountInput, FormFooter, apiFieldErrors, num } from './FormKit';

const TYPE_OPTIONS = Object.entries(GOAL_TYPES).map(([value, label]) => ({ value, label }));
const ordinal = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const DAY_OPTIONS = Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: `${ordinal(i + 1)} of each month` }));

export function GoalForm({ open, onOpenChange, initial }) {
  const fin = useFinance();
  const editing = Boolean(initial?.id);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: initial?.name || '',
      goalType: initial?.goalType || 'emergency_fund',
      targetAmount: initial?.targetAmount != null ? String(initial.targetAmount) : '',
      targetDate: initial?.targetDate ?? addMonths(fin.today, 12),
      initialAmount: initial?.initialAmount != null ? String(initial.initialAmount) : '',
      hasPlan: Boolean(initial?.plan?.amount),
      planAmount: initial?.plan?.amount != null ? String(initial.plan.amount) : '',
      planDay: String(initial?.plan?.day || 1),
      notes: initial?.notes || '',
    });
    setErrors({});
  }, [open, initial, fin.today]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));

  // Live preview from the same engine that evaluates saved goals
  const preview = useMemo(() => {
    const target = num(form.targetAmount);
    if (!(target > 0)) return null;
    const g = { id: initial?.id || 'preview', name: form.name || 'Goal', targetAmount: target, targetDate: form.targetDate || null, initialAmount: num(form.initialAmount) || 0, plan: form.hasPlan && num(form.planAmount) > 0 ? { amount: num(form.planAmount), day: Number(form.planDay) } : null, status: 'active' };
    return evaluateGoal(g, fin.state.transactions, fin.today);
  }, [form, fin.state.transactions, fin.today, initial?.id]);

  const submit = async (ev) => {
    ev.preventDefault();
    const target = num(form.targetAmount);
    const e = {};
    if (!form.name?.trim()) e.name = 'Name your goal';
    if (!(target > 0)) e.targetAmount = 'Enter a target greater than zero';
    if (form.targetDate && form.targetDate <= fin.today && !editing) e.targetDate = 'Pick a date in the future';
    if (form.initialAmount !== '' && !(num(form.initialAmount) >= 0)) e.initialAmount = 'Enter zero or more';
    if (form.hasPlan && !(num(form.planAmount) > 0)) e.planAmount = 'Enter a monthly amount';
    setErrors(e);
    if (Object.keys(e).length || saving) return;
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      goalType: form.goalType,
      targetAmount: target,
      targetDate: form.targetDate || null,
      initialAmount: num(form.initialAmount) || 0,
      plan: form.hasPlan ? { amount: num(form.planAmount), day: Number(form.planDay) } : null,
      notes: form.notes?.trim() || '',
    };
    try {
      if (editing) await fin.updateGoal(initial.id, payload);
      else await fin.addGoal({ ...payload, status: 'active' });
      toast.success(editing ? 'Goal updated' : 'Goal created');
      onOpenChange(false);
    } catch (err) {
      setErrors(apiFieldErrors(err));
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={editing ? 'Edit goal' : 'New savings goal'} description="FinAura checks every goal against your real cash flow.">
        <form onSubmit={submit} noValidate>
          <div className="grid gap-4 p-5">
            <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
              <Field label="Goal name" htmlFor="goal-name" error={errors.name}>
                <Input id="goal-name" autoFocus value={form.name || ''} onChange={set('name')} placeholder="e.g. Emergency fund, Goa trip, New laptop" maxLength={80} />
              </Field>
              <Field label="Type">
                <Select value={form.goalType} onValueChange={set('goalType')} options={TYPE_OPTIONS} aria-label="Goal type" />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Target amount" htmlFor="goal-target" error={errors.targetAmount}>
                <AmountInput id="goal-target" value={form.targetAmount || ''} onChange={set('targetAmount')} placeholder="0" />
              </Field>
              <Field label="Target date (optional)" htmlFor="goal-date" error={errors.targetDate}>
                <Input id="goal-date" type="date" value={form.targetDate || ''} min={fin.today} onChange={set('targetDate')} />
              </Field>
            </div>
            <Field label="Already saved (optional)" htmlFor="goal-initial" error={errors.initialAmount} hint="Money you've already put aside for this goal before today.">
              <AmountInput id="goal-initial" value={form.initialAmount || ''} onChange={set('initialAmount')} placeholder="0" />
            </Field>
            <div className="rounded-lg border border-border bg-background-2/60 p-3.5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span>
                  <span className="block text-[13px] font-medium">Monthly savings plan</span>
                  <span className="block text-xs text-muted-foreground">Scheduled transfers appear in your cash-flow forecast.</span>
                </span>
                <Switch checked={!!form.hasPlan} onCheckedChange={set('hasPlan')} aria-label="Enable monthly savings plan" />
              </label>
              {form.hasPlan && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Amount per month" error={errors.planAmount}>
                    <AmountInput value={form.planAmount || ''} onChange={set('planAmount')} aria-label="Monthly plan amount" />
                  </Field>
                  <Field label="Transfer on">
                    <Select value={form.planDay} onValueChange={set('planDay')} options={DAY_OPTIONS} aria-label="Transfer day" />
                  </Field>
                </div>
              )}
            </div>
            <Field label="Notes (optional)" htmlFor="goal-notes">
              <Textarea id="goal-notes" value={form.notes || ''} onChange={set('notes')} maxLength={1000} />
            </Field>
            {preview && !preview.achieved && (
              <div className="rounded-lg border border-primary/20 bg-primary-soft px-3.5 py-3 text-[13px]">
                {preview.requiredMonthly != null ? (
                  <>
                    Needs <b className="tnum">{formatINR(preview.requiredMonthly)}/month</b> to reach {formatINR(preview.targetAmount)} by {formatDate(preview.targetDate, { withYear: true })}.
                  </>
                ) : (
                  <>No deadline: progress is tracked without a required pace.</>
                )}
                {preview.projectedDate && <span className="text-muted-foreground"> At your plan you’d finish by {formatDate(preview.projectedDate, { withYear: true })}.</span>}
              </div>
            )}
          </div>
          <FormFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save changes' : 'Create goal'}
            </Button>
          </FormFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ContributionForm({ open, onOpenChange, goal }) {
  const fin = useFinance();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(fin.today);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const requestId = useRef(uid('req'));

  useEffect(() => {
    if (!open) return;
    setAmount(goal?.plan?.amount ? String(Math.min(goal.plan.amount, goal.remaining || goal.plan.amount)) : '');
    setDate(fin.today);
    setNotes('');
    setError(null);
    requestId.current = uid('req');
  }, [open, goal, fin.today]);

  const submit = async (ev) => {
    ev.preventDefault();
    const a = num(amount);
    if (!(a > 0)) return setError('Enter an amount greater than zero');
    if (saving) return;
    setSaving(true);
    try {
      await fin.addContribution(goal.id, { amount: Math.round(a * 100) / 100, date, notes: notes.trim(), clientRequestId: requestId.current });
      toast.success(`${formatINR(a)} added to ${goal.name}`);
      onOpenChange(false);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {goal && (
        <DialogContent title={`Add money to ${goal.name}`} description="Recorded as a transfer to savings: it lowers your account balance but counts as saving, not spending.">
          <form onSubmit={submit} noValidate>
            <div className="grid gap-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Amount" error={error}>
                  <AmountInput autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Contribution amount" />
                </Field>
                <Field label="Date">
                  <Input type="date" value={date} max={fin.today} onChange={(e) => setDate(e.target.value)} aria-label="Contribution date" />
                </Field>
              </div>
              <Field label="Note (optional)">
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={200} placeholder="e.g. Moved to RD account" aria-label="Note" />
              </Field>
              {goal.remaining > 0 && (
                <p className="text-xs text-muted-foreground">
                  {formatINR(goal.remaining)} left to reach {formatINR(goal.targetAmount)}.
                </p>
              )}
            </div>
            <FormFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Add money
              </Button>
            </FormFooter>
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
