import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { categoryColor } from '@/lib/charts';
import { formatDate, formatINR } from '@/lib/format';
import { cn } from '@/lib/utils';

export function CategoryDot({ category, className }) {
  return <span className={cn('size-2 shrink-0 rounded-[3px]', className)} style={{ background: categoryColor(category) }} />;
}

export function TxIcon({ type }) {
  const income = type === 'income';
  return (
    <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg border', income ? 'border-positive/20 bg-positive/10 text-positive' : 'border-border-strong bg-card-2 text-muted-foreground')}>
      {income ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
    </span>
  );
}

export function CompactTxRow({ t, onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-accent">
      <TxIcon type={t.type} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium">{t.merchant}</span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CategoryDot category={t.category} /> {t.category} · {formatDate(t.date)}
        </span>
      </span>
      <span className={cn('tnum text-[13px] font-medium', t.type === 'income' && 'text-positive')}>{formatINR(t.type === 'income' ? t.amount : -t.amount, { sign: true })}</span>
    </button>
  );
}
