import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, MoreHorizontal, Pencil, Plus, Receipt, Search, Trash2, X } from 'lucide-react';
import { ALL_CATEGORIES } from '@shared/engine/categories.js';
import { useFinance } from '@/context/FinanceContext';
import { formatDate, formatINR } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge, Segmented } from '@/components/ui/misc';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown';
import { EmptyState, PageHeader } from '@/components/common';
import { CategoryDot, TxIcon } from '@/components/TransactionRow';
import { TransactionForm } from '@/components/forms/TransactionForm';

const PAGE = 20;

function SortIcon({ k, sort }) {
  if (sort.key !== k) return <ArrowUpDown className="size-3 opacity-50" />;
  return sort.dir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />;
}

export default function Transactions() {
  const fin = useFinance();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [type, setType] = useState('all');
  const [category, setCategory] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setQ(params.get('q') || '');
  }, [params]);
  useEffect(() => {
    setPage(1);
  }, [q, type, category, from, to, sort]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const rows = fin.state.transactions.filter(
      (t) =>
        (type === 'all' || t.type === type) &&
        (category === 'all' || t.category === category) &&
        (!from || t.date >= from) &&
        (!to || t.date <= to) &&
        (!needle || [t.merchant, t.description, t.notes, t.category].some((f) => f?.toLowerCase().includes(needle))),
    );
    const dir = sort.dir === 'asc' ? 1 : -1;
    return rows.sort((a, b) => {
      if (sort.key === 'amount') return (a.amount - b.amount) * dir || (a.date < b.date ? 1 : -1);
      return (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || '') < (b.createdAt || '') ? -1 : 1) * dir;
    });
  }, [fin.state.transactions, q, type, category, from, to, sort]);

  const totals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const t of filtered) {
      if (t.type === 'income') inc += t.amount;
      else exp += t.amount;
    }
    return { inc, exp };
  }, [filtered]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const rows = filtered.slice((page - 1) * PAGE, page * PAGE);
  const hasFilters = q || type !== 'all' || category !== 'all' || from || to;

  const clear = () => {
    setQ('');
    setType('all');
    setCategory('all');
    setFrom('');
    setTo('');
    setParams({});
  };

  const toggleSort = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }));

  const openEdit = (t) => {
    setEditing(t);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await fin.deleteTransaction(deleting.id);
      toast.success('Transaction deleted');
      setDeleting(null);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const rowMenu = (t) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${t.merchant}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => openEdit(t)}>
          <Pencil /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem destructive onSelect={() => setDeleting(t)}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <>
      <PageHeader guide="transactions"
        title="Transactions"
        description="Every confirmed income and expense. Changes flow instantly into analytics, forecasts and your health score."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> Add transaction
          </Button>
        }
      />

      <Card className="mb-4 p-3">
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search merchant, notes or category" className="pl-9" aria-label="Search transactions" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented value={type} onChange={setType} options={[{ value: 'all', label: 'All' }, { value: 'income', label: 'Income' }, { value: 'expense', label: 'Expenses' }]} />
            <Select value={category} onValueChange={setCategory} options={[{ value: 'all', label: 'All categories' }, ...ALL_CATEGORIES.map((c) => ({ value: c, label: c }))]} className="h-8 w-[160px] text-[13px]" aria-label="Filter by category" />
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 w-[140px] text-[13px]" aria-label="From date" />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 w-[140px] text-[13px]" aria-label="To date" />
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clear}>
                <X /> Clear
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 px-1 text-[13px] text-muted-foreground">
        <span>
          <span className="tnum font-medium text-foreground">{filtered.length}</span> transactions
        </span>
        <span>
          In <span className="tnum font-medium text-positive">{formatINR(totals.inc)}</span>
        </span>
        <span>
          Out <span className="tnum font-medium text-foreground">{formatINR(totals.exp)}</span>
        </span>
        <span>
          Net <span className={cn('tnum font-medium', totals.inc - totals.exp >= 0 ? 'text-positive' : 'text-negative')}>{formatINR(totals.inc - totals.exp, { sign: true })}</span>
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={hasFilters ? 'No transactions match these filters' : 'No transactions yet'}
          description={hasFilters ? 'Try a different search or clear the filters.' : 'Add your income and expenses to start building your financial picture.'}
          action={hasFilters ? <Button variant="secondary" onClick={clear}>Clear filters</Button> : <Button onClick={() => setFormOpen(true)}><Plus /> Add transaction</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          {/* Desktop table */}
          <table className="hidden w-full text-left text-[13px] md:table">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">
                  <button className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground" onClick={() => toggleSort('date')}>
                    Date <SortIcon k="date" sort={sort} />
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">Merchant</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Notes</th>
                <th className="px-4 py-3 text-right font-medium">
                  <button className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground" onClick={() => toggleSort('amount')}>
                    Amount <SortIcon k="amount" sort={sort} />
                  </button>
                </th>
                <th className="w-12 px-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="group border-b border-border/60 last:border-0 hover:bg-accent/50">
                  <td className="tnum whitespace-nowrap px-4 py-2.5 text-muted-foreground">{formatDate(t.date, { withYear: true })}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <TxIcon type={t.type} />
                      <span className="font-medium">{t.merchant}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <CategoryDot category={t.category} /> {t.category}
                    </span>
                  </td>
                  <td className="max-w-[220px] truncate px-4 py-2.5 text-muted-foreground" title={t.notes}>
                    {t.notes || <span className="text-subtle-foreground">—</span>}
                  </td>
                  <td className={cn('tnum whitespace-nowrap px-4 py-2.5 text-right font-medium', t.type === 'income' && 'text-positive')}>{formatINR(t.type === 'income' ? t.amount : -t.amount, { sign: true, decimals: t.amount % 1 ? 2 : 0 })}</td>
                  <td className="px-2 py-2.5 text-right opacity-60 group-hover:opacity-100">
                    {rowMenu(t)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {/* Mobile list */}
          <ul className="divide-y divide-border md:hidden">
            {rows.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-3 py-3">
                <TxIcon type={t.type} />
                <button className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => openEdit(t)}>
                  <div className="truncate text-[13px] font-medium">{t.merchant}</div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CategoryDot category={t.category} /> {t.category} · {formatDate(t.date)}
                  </div>
                </button>
                <span className={cn('tnum text-[13px] font-medium', t.type === 'income' && 'text-positive')}>{formatINR(t.type === 'income' ? t.amount : -t.amount, { sign: true })}</span>
                {rowMenu(t)}
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
              <span>
                Page {page} of {pages}
              </span>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon-sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
                  <ChevronLeft />
                </Button>
                <Button variant="ghost" size="icon-sm" disabled={page === pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
                  <ChevronRight />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {fin.mode === 'demo' && (
        <p className="mt-3 text-center text-xs text-subtle-foreground">
          <Badge tone="primary" className="mr-1.5">Demo</Badge>Changes are kept only in this browser tab.
        </p>
      )}

      <TransactionForm open={formOpen} onOpenChange={setFormOpen} initial={editing} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this transaction?"
        description={deleting ? `${deleting.merchant} · ${formatINR(deleting.amount)} on ${formatDate(deleting.date, { withYear: true })}. Your balance and analytics will be recalculated. This can’t be undone.` : ''}
        confirmLabel="Delete"
        loading={busy}
        onConfirm={confirmDelete}
      />
    </>
  );
}
