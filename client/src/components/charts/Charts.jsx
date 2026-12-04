import { useId } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, ComposedChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceDot } from 'recharts';
import { formatINR, formatPct } from '@/lib/format';
import { categoryColor, foldCategories } from '@/lib/charts';
import { ChartTooltip, axisProps, compactINR } from './ChartTooltip';

const grid = <CartesianGrid vertical={false} stroke="var(--chart-grid)" />;

/** Single-series balance area (projected or historical). */
export function BalanceAreaChart({ data, height = 260, threshold, xKey = 'label', yKey = 'balance', lowest, color = 'var(--chart-income)', name = 'Balance', tickInterval = 'preserveStartEnd', tooltipTitle }) {
  const id = useId().replace(/:/g, '');
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`bal-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.28} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid}
        <XAxis dataKey={xKey} {...axisProps} interval={tickInterval} minTickGap={28} />
        <YAxis {...axisProps} tickFormatter={compactINR} width={52} />
        {threshold != null && <ReferenceLine y={threshold} stroke="var(--warning)" strokeDasharray="4 4" strokeOpacity={0.6} label={{ value: 'Comfort threshold', position: 'insideTopRight', fill: 'var(--warning)', fontSize: 10 }} />}
        <ReferenceLine y={0} stroke="var(--border-strong)" />
        <Tooltip cursor={{ stroke: 'var(--border-strong)' }} content={<ChartTooltip title={tooltipTitle} />} />
        <Area animationDuration={650} type="monotone" dataKey={yKey} name={name} stroke={color} strokeWidth={2} fill={`url(#bal-${id})`} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--card)' }} />
        {lowest && <ReferenceDot x={lowest.x} y={lowest.y} r={4} fill="var(--warning)" stroke="var(--card)" strokeWidth={2} />}
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Grouped income vs expense bars per month. */
export function IncomeExpenseBars({ data, height = 260 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="28%">
        {grid}
        <XAxis dataKey="label" {...axisProps} />
        <YAxis {...axisProps} tickFormatter={compactINR} width={52} />
        <Tooltip cursor={{ fill: 'var(--accent)' }} content={<ChartTooltip rows={(p) => [{ label: 'Income', value: p.income, color: 'var(--chart-income)' }, { label: 'Expenses', value: p.expenses, color: 'var(--chart-expense)' }, { label: 'Net', value: p.net }]} />} />
        <Legend verticalAlign="top" align="right" height={28} iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--muted-foreground)' }} />
        <Bar animationDuration={650} dataKey="income" name="Income" fill="var(--chart-income)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        <Bar animationDuration={650} dataKey="expenses" name="Expenses" fill="var(--chart-expense)" radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Spending by category: donut + ranked legend with amounts (identity never colour-only). */
export function CategoryBreakdown({ categories, height = 200, compact }) {
  const rows = foldCategories(categories);
  const total = rows.reduce((a, r) => a + r.amount, 0);
  return (
    <div className={compact ? 'flex flex-col gap-4' : 'flex flex-col items-center gap-6 sm:flex-row'}>
      <div className="relative shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="amount" nameKey="category" innerRadius="68%" outerRadius="100%" paddingAngle={1.2} stroke="var(--card)" strokeWidth={2} isAnimationActive>
              {rows.map((r) => (
                <Cell key={r.category} fill={categoryColor(r.category)} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip title={(p) => p.category} rows={(p) => [{ label: 'Spent', value: p.amount, color: categoryColor(p.category) }, { label: 'Share', raw: formatPct(p.share, 1) }, ...(p.members ? [{ label: 'Includes', raw: p.members.join(', ') }] : [])]} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-[11px] text-muted-foreground">Total spent</div>
            <div className="font-figure text-lg font-semibold">{formatINR(total, { compact: total >= 100000 })}</div>
          </div>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2">
        {rows.map((r) => (
          <li key={r.category} className="flex items-center gap-3 text-[13px]">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: categoryColor(r.category) }} />
            <span className="min-w-0 flex-1 truncate text-muted-foreground" title={r.members?.join(', ')}>
              {r.category}
            </span>
            <span className="tnum w-12 text-right text-xs text-subtle-foreground">{formatPct(r.share)}</span>
            <span className="tnum w-20 text-right font-medium">{formatINR(r.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Baseline vs simulated projected balance. */
export function ScenarioChart({ data, height = 320, threshold }) {
  const id = useId().replace(/:/g, '');
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`sim-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-income)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--chart-income)" stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid}
        <XAxis dataKey="label" {...axisProps} minTickGap={36} />
        <YAxis {...axisProps} tickFormatter={compactINR} width={52} />
        <ReferenceLine y={0} stroke="var(--negative)" strokeOpacity={0.5} />
        {threshold != null && <ReferenceLine y={threshold} stroke="var(--warning)" strokeDasharray="4 4" strokeOpacity={0.5} />}
        <Tooltip
          cursor={{ stroke: 'var(--border-strong)' }}
          content={
            <ChartTooltip
              rows={(p) => [
                { label: 'Baseline', value: p.baseline, color: 'var(--chart-baseline)' },
                { label: 'With decisions', value: p.simulated, color: 'var(--chart-income)' },
                { label: 'Difference', raw: formatINR(p.difference, { sign: true }) },
              ]}
            />
          }
        />
        <Legend verticalAlign="top" align="right" height={28} iconType="plainline" wrapperStyle={{ fontSize: 12, color: 'var(--muted-foreground)' }} />
        <Line animationDuration={650} type="monotone" dataKey="baseline" name="Baseline" stroke="var(--chart-baseline)" strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{ r: 4 }} />
        <Area animationDuration={650} type="monotone" dataKey="simulated" name="With decisions" stroke="var(--chart-income)" strokeWidth={2} fill={`url(#sim-${id})`} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--card)' }} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/** Daily inflow (up) and outflow (down) bars for the forecast window. */
export function FlowBars({ data, height = 140 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} stackOffset="sign" barCategoryGap={2}>
        <XAxis dataKey="label" {...axisProps} minTickGap={28} />
        <YAxis {...axisProps} tickFormatter={compactINR} width={52} />
        <ReferenceLine y={0} stroke="var(--border-strong)" />
        <Tooltip cursor={{ fill: 'var(--accent)' }} content={<ChartTooltip rows={(p) => [{ label: 'Money in', value: p.inflow, color: 'var(--chart-income)' }, { label: 'Scheduled out', value: p.outflow, color: 'var(--chart-expense)' }, { label: 'Everyday (est.)', value: p.discretionary }]} />} />
        <Bar animationDuration={650} dataKey="inflow" name="Money in" fill="var(--chart-income)" stackId="f" radius={[3, 3, 0, 0]} maxBarSize={14} />
        <Bar animationDuration={650} dataKey="negOutflow" name="Scheduled out" fill="var(--chart-expense)" stackId="f" radius={[3, 3, 0, 0]} maxBarSize={14} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Tiny trend line for the health score history. */
export function ScoreTrend({ data, height = 160 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id="score-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-income)" stopOpacity={0.25} />
            <stop offset="100%" stopColor="var(--chart-income)" stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid}
        <XAxis dataKey="label" {...axisProps} />
        <YAxis {...axisProps} domain={[0, 100]} ticks={[0, 50, 100]} width={40} />
        <Tooltip content={<ChartTooltip rows={(p) => [{ label: 'Score', raw: `${p.score}/100`, color: 'var(--chart-income)' }]} />} />
        <Area animationDuration={650} type="monotone" dataKey="score" name="Score" stroke="var(--chart-income)" strokeWidth={2} fill="url(#score-grad)" dot={{ r: 3, fill: 'var(--chart-income)', stroke: 'var(--card)', strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
