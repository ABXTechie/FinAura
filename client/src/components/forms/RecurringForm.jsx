import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { EXPENSE_CATEGORIES, suggestCategory } from '@shared/engine/categories.js';
import { monthlyEquivalent, yearlyEquivalent } from '@shared/engine/recurrence.js';
import { useFinance } from '@/context/FinanceContext';
import { formatINR } from '@/lib/format';
import { Dialog, DialogContent } from '../ui/dialog';
import { Button } from '../ui/button';
import { Field, Input, Textarea } from '../ui/input';
import { Select } from '../ui/select';
import { AmountInput, FormFooter, apiFieldErrors, num } from './FormKit';

const FREQ = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
];

export function RecurringForm({ open, onOpenChange, initial }) {
  const fin = useFinance();
  const editing = Boolean(initial?.id);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({ name: '', frequency: 'monthly', nextBillingDate: fin.today, category: 'Subscriptions', status: 'active', notes: '', ...(initial || {}), amount: initial?.amount != null ? String(initial.amount) : '' });
    setErrors({});
  }, [open, initial, fin.today]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));
  const amount = num(form.amount);

  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!form.name?.trim()) e.name = 'Name is required';
    if (!(amount > 0)) e.amount = 'Enter an amount greater than zero';
    if (!form.nextBillingDate) e.nextBillingDate = 'Pick the next billing date';
    setErrors(e);
    if (Object.keys(e).length || saving) return;
    setSaving(true);
    const payload = { name: form.name.trim(), amount: Math.round(amount * 100) / 100, frequency: form.frequency, nextBillingDate: form.nextBillingDate, category: form.category, status: form.status, notes: form.notes?.trim() || '' };
    try {
      if (editing) await fin.updateRecurring(initial.id, payload);
      else await fin.addRecurring(payload);
      toast.success(editing ? 'Recurring payment updated' : 'Recurring payment added');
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
      <DialogContent title={editing ? 'Edit recurring payment' : 'Add recurring payment'} description="Subscriptions, rent, memberships — anything that repeats.">
        <form onSubmit={submit} noValidate>
          <div className="grid gap-4 p-5">
            <Field label="Service or payment name" htmlFor="rec-name" error={errors.name}>
              <Input
                id="rec-name"
                autoFocus
                value={form.name || ''}
                onChange={(e) => {
                  const v = e.target.value;
                  const s = suggestCategory(v, 'expense');
                  setForm((f) => ({ ...f, name: v, ...(s && !editing ? { category: s.category } : {}) }));
                }}
                placeholder="e.g. Netflix, Gym membership, Rent"
                maxLength={80}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Amount" htmlFor="rec-amount" error={errors.amount}>
                <AmountInput id="rec-amount" value={form.amount || ''} onChange={set('amount')} />
              </Field>
              <Field label="Billing frequency">
                <Select value={form.frequency} onValueChange={set('frequency')} options={FREQ} aria-label="Billing frequency" />
              </Field>
              <Field label="Next billing date" htmlFor="rec-date" error={errors.nextBillingDate}>
                <Input id="rec-date" type="date" value={form.nextBillingDate || ''} onChange={set('nextBillingDate')} />
              </Field>
              <Field label="Category">
                <Select value={form.category} onValueChange={set('category')} options={EXPENSE_CATEGORIES} aria-label="Category" />
              </Field>
            </div>
            {editing && (
              <Field label="Status">
                <Select value={form.status} onValueChange={set('status')} options={[{ value: 'active', label: 'Active' }, { value: 'paused', label: 'Paused' }, { value: 'cancelled', label: 'Cancelled' }]} aria-label="Status" />
              </Field>
            )}
            <Field label="Notes (optional)" htmlFor="rec-notes">
              <Textarea id="rec-notes" value={form.notes || ''} onChange={set('notes')} maxLength={1000} />
            </Field>
            {amount > 0 && (
              <div className="flex items-center justify-between rounded-lg border border-border bg-background-2 px-3 py-2.5 text-[13px]">
                <span className="text-muted-foreground">Costs you</span>
                <span className="tnum font-medium">
                  {formatINR(monthlyEquivalent(amount, form.frequency))}/month · {formatINR(yearlyEquivalent(amount, form.frequency))}/year
                </span>
              </div>
            )}
          </div>
          <FormFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save changes' : 'Add payment'}
            </Button>
          </FormFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
