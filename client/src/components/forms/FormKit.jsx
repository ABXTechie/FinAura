import { forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { Input } from '../ui/input';

export const AmountInput = forwardRef(function AmountInput({ className, ...props }, ref) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
      <Input ref={ref} type="number" inputMode="decimal" min="0" step="0.01" className={cn('pl-7 tnum', className)} {...props} />
    </div>
  );
});

export function FormFooter({ children }) {
  return <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-popover px-5 py-3.5">{children}</div>;
}

export function apiFieldErrors(err) {
  const out = {};
  for (const d of err?.details || []) if (d.path && !out[d.path]) out[d.path] = d.message;
  return out;
}

export const num = (v) => (v === '' || v == null ? NaN : Number(v));
