import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Sparkles } from 'lucide-react';
import { categoriesFor, suggestCategory } from '@shared/engine/categories.js';
import { useFinance } from '@/context/FinanceContext';
import { uid } from '@/lib/utils';
import { Dialog, DialogContent } from '../ui/dialog';
import { Button } from '../ui/button';
import { Field, Input, Textarea } from '../ui/input';
import { Select } from '../ui/select';
import { Segmented } from '../ui/misc';
import { AmountInput, FormFooter, apiFieldErrors, num } from './FormKit';

const blank = (today) => ({ type: 'expense', amount: '', merchant: '', category: 'Food', date: today, notes: '', goalId: '' });

export function TransactionForm({ open, onOpenChange, initial }) {
  const fin = useFinance();
  const editing = Boolean(initial?.id);
  const [form, setForm] = useState(blank(fin.today));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [suggested, setSuggested] = useState(null);
  const categoryTouched = useRef(false);
  const requestId = useRef(uid('req'));

  useEffect(() => {
    if (!open) return;
    setForm(initial ? { ...blank(fin.today), ...initial, amount: String(initial.amount ?? ''), goalId: initial.goalId || '' } : blank(fin.today));
    setErrors({});
    setSuggested(null);
    categoryTouched.current = editing;
    requestId.current = uid('req'); // one idempotency key per form session
  }, [open, initial, editing, fin.today]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));

  // Suggest a category from the merchant text (until the user picks one themselves)
  useEffect(() => {
    const s = suggestCategory(form.merchant, form.type);
    setSuggested(s);
    if (s && !categoryTouched.current) setForm((f) => ({ ...f, category: s.category }));
  }, [form.merchant, form.type]);

  const categories = useMemo(() => categoriesFor(form.type), [form.type]);

  const validate = () => {
    const e = {};
    const a = num(form.amount);
    if (!(a > 0)) e.amount = 'Enter an amount greater than zero';
    else if (a > 1e10) e.amount = 'Amount is too large';
    if (!form.merchant.trim()) e.merchant = 'Add a merchant or short description';
    if (!form.date) e.date = 'Pick a date';
    if (!categories.includes(form.category)) e.category = 'Choose a category';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (saving || !validate()) return;
    setSaving(true);
    const linkGoal = form.type === 'expense' && form.category === 'Savings' && form.goalId;
    const payload = { type: form.type, amount: Math.round(num(form.amount) * 100) / 100, merchant: form.merchant.trim(), category: form.category, date: form.date, notes: form.notes?.trim() || '', goalId: linkGoal ? form.goalId : null };
    try {
      if (editing) {
        await fin.updateTransaction(initial.id, payload);
        toast.success('Transaction updated');
      } else {
        await fin.addTransaction({ ...payload, clientRequestId: requestId.current });
        toast.success(`${payload.type === 'income' ? 'Income' : 'Expense'} added`);
      }
      onOpenChange(false);
    } catch (err) {
      setErrors(apiFieldErrors(err));
      toast.error(err.message || 'Could not save the transaction');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={editing ? 'Edit transaction' : 'Add transaction'} description="Recorded transactions update every view instantly.">
        <form onSubmit={submit} noValidate>
          <div className="grid gap-4 p-5">
            <Segmented
              value={form.type}
              onChange={(t) => {
                categoryTouched.current = false;
                setForm((f) => ({ ...f, type: t, category: t === 'income' ? 'Salary' : 'Food' }));
              }}
              options={[
                { value: 'expense', label: 'Expense' },
                { value: 'income', label: 'Income' },
              ]}
              className="w-fit"
              size="md"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Amount" htmlFor="tx-amount" error={errors.amount}>
                <AmountInput id="tx-amount" autoFocus value={form.amount} onChange={set('amount')} placeholder="0" aria-invalid={!!errors.amount} />
              </Field>
              <Field label="Date" htmlFor="tx-date" error={errors.date}>
                <Input id="tx-date" type="date" value={form.date} onChange={set('date')} max="2100-12-31" aria-invalid={!!errors.date} />
              </Field>
            </div>
            <Field label={form.type === 'income' ? 'Source' : 'Merchant or description'} htmlFor="tx-merchant" error={errors.merchant}>
              <Input id="tx-merchant" value={form.merchant} onChange={set('merchant')} placeholder={form.type === 'income' ? 'e.g. Salary · Acme Corp' : 'e.g. Swiggy, Uber, BigBasket'} maxLength={120} aria-invalid={!!errors.merchant} />
            </Field>
            <Field
              label="Category"
              error={errors.category}
              hint={
                suggested && suggested.category === form.category && !editing ? (
                  <span className="inline-flex items-center gap-1 text-primary">
                    <Sparkles className="size-3" /> Suggested from “{suggested.keyword}”
                  </span>
                ) : null
              }
            >
              <Select
                value={form.category}
                onValueChange={(v) => {
                  categoryTouched.current = true;
                  set('category')(v);
                }}
                options={categories}
                aria-label="Category"
              />
            </Field>
            {form.type === 'expense' && form.category === 'Savings' && (fin.state.goals || []).some((g) => g.status !== 'archived') && (
              <Field label="Savings goal (optional)" hint="Linking adds this transfer to the goal's progress.">
                <Select
                  value={form.goalId || 'none'}
                  onValueChange={(v) => set('goalId')(v === 'none' ? '' : v)}
                  options={[{ value: 'none', label: 'Not linked to a goal' }, ...fin.state.goals.filter((g) => g.status !== 'archived').map((g) => ({ value: g.id, label: g.name }))]}
                  aria-label="Savings goal"
                />
              </Field>
            )}
            <Field label="Notes (optional)" htmlFor="tx-notes">
              <Textarea id="tx-notes" value={form.notes} onChange={set('notes')} maxLength={1000} placeholder="Anything worth remembering" />
            </Field>
          </div>
          <FormFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save changes' : 'Add transaction'}
            </Button>
          </FormFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
