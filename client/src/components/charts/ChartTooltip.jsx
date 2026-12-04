import { formatINR } from '@/lib/format';

/** Recharts tooltip content: title + one row per series (swatch, label, value). */
export function ChartTooltip({ active, payload, label, title, rows, formatter = (v) => formatINR(v) }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  const items = rows ? rows(point) : payload.map((p) => ({ label: p.name, value: p.value, color: p.color || p.stroke || p.fill }));
  return (
    <div className="min-w-44 rounded-lg border border-border-strong bg-popover/95 px-3 py-2.5 text-xs shadow-2xl shadow-black/40 backdrop-blur">
      <div className="mb-1.5 font-medium text-foreground">{title ? title(point) : label}</div>
      <div className="flex flex-col gap-1">
        {items.map((it) => (
          <div key={it.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              {it.color && <span className="size-2 rounded-[2px]" style={{ background: it.color }} />}
              {it.label}
            </span>
            <span className="tnum font-medium text-foreground">{it.raw ?? formatter(it.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export const axisProps = {
  tick: { fill: 'var(--chart-axis)', fontSize: 11 },
  tickLine: false,
  axisLine: false,
};

export const compactINR = (v) => formatINR(v, { compact: true });
