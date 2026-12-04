import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useFinance } from '@/context/FinanceContext';
import { Dialog, DialogContent } from '../ui/dialog';
import { Button } from '../ui/button';
import { Field, Input, Textarea } from '../ui/input';
import { Select } from '../ui/select';
import { AmountInput, FormFooter, apiFieldErrors, num } from './FormKit';

const TYPES = [
  { value: 'income', label: 'Expected income' },
  { value: 'bill', label: 'Bill' },
  { value: 'emi', label: 'EMI / loan instalment' },
  { value: 'expense', label: 'Planned expense' },
];
const REC = [
  { value: 'none', label: 'One-time' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
];

export function EventForm({ open, onOpenChange, initial }) {
  const fin = useFinance();
  const editing = Boolean(initial?.id);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({ title: '', eventType: 'bill', date: fin.today, recurrence: 'none', endDate: '', status: 'scheduled', notes: '', ...(initial || {}), amount: initial?.amount != null ? String(initial.amount) : '' });
    setErrors({});
  }, [open, initial, fin.today]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));

  const submit = async (ev) => {
    ev.preventDefault();
    const amount = num(form.amount);
    const e = {};
    if (!form.title?.trim()) e.title = 'Give this event a name';
    if (!(amount > 0)) e.amount = 'Enter an amount greater than zero';
    if (!form.date) e.date = 'Pick a date';
    if (form.endDate && form.endDate < form.date) e.endDate = 'End date must be after the start';
    setErrors(e);
    if (Object.keys(e).length || saving) return;
    setSaving(true);
    const payload = { title: form.title.trim(), amount, eventType: form.eventType, date: form.date, recurrence: form.recurrence, endDate: form.recurrence !== 'none' && form.endDate ? form.endDate : null, status: form.status, notes: form.notes?.trim() || '' };
    try {
      if (editing) await fin.updateEvent(initial.id, payload);
      else await fin.addEvent(payload);
      toast.success(editing ? 'Event updated' : 'Event scheduled');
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
      <DialogContent title={editing ? 'Edit scheduled event' : 'Schedule a financial event'} description="Expected income, bills and EMIs feed straight into your forecast.">
        <form onSubmit={submit} noValidate>
          <div className="grid gap-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type">
                <Select value={form.eventType} onValueChange={set('eventType')} options={TYPES} aria-label="Event type" />
              </Field>
              <Field label="Amount" htmlFor="evt-amount" error={errors.amount}>
                <AmountInput id="evt-amount" value={form.amount || ''} onChange={set('amount')} />
              </Field>
            </div>
            <Field label="Title" htmlFor="evt-title" error={errors.title}>
              <Input id="evt-title" autoFocus value={form.title || ''} onChange={set('title')} placeholder="e.g. Salary, Credit card bill, Bike EMI" maxLength={100} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date" htmlFor="evt-date" error={errors.date}>
                <Input id="evt-date" type="date" value={form.date || ''} onChange={set('date')} />
              </Field>
              <Field label="Repeats">
                <Select value={form.recurrence} onValueChange={set('recurrence')} options={REC} aria-label="Repeats" />
              </Field>
            </div>
            {form.recurrence !== 'none' && (
              <Field label="Ends on (optional)" htmlFor="evt-end" error={errors.endDate} hint="Leave empty if it repeats indefinitely.">
                <Input id="evt-end" type="date" value={form.endDate || ''} onChange={set('endDate')} />
              </Field>
            )}
            {editing && (
              <Field label="Status">
                <Select value={form.status} onValueChange={set('status')} options={[{ value: 'scheduled', label: 'Scheduled' }, { value: 'completed', label: 'Completed' }, { value: 'cancelled', label: 'Cancelled' }]} aria-label="Status" />
              </Field>
            )}
            <Field label="Notes (optional)" htmlFor="evt-notes">
              <Textarea id="evt-notes" value={form.notes || ''} onChange={set('notes')} maxLength={1000} />
            </Field>
          </div>
          <FormFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save changes' : 'Schedule event'}
            </Button>
          </FormFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
