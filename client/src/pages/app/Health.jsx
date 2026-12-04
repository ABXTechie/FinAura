import { motion } from 'framer-motion';
import { Calculator, Lightbulb, ShieldAlert } from 'lucide-react';
import { useFinance } from '@/context/FinanceContext';
import { useAsync } from '@/hooks/useAsync';
import { formatPct, monthLabel } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, Skeleton } from '@/components/ui/misc';
import { ErrorState, PageHeader } from '@/components/common';
import { ScoreTrend } from '@/components/charts/Charts';

const toneColor = (score) => (score >= 75 ? 'var(--positive)' : score >= 50 ? 'var(--warning)' : 'var(--negative)');

function ScoreRing({ score, size = 188 }) {
  const r = size / 2 - 12;
  const circ = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`Score ${score} out of 100`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border-strong)" strokeWidth="10" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={toneColor(score)}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: circ * (1 - score / 100) }}
          transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="font-figure text-5xl font-semibold">{score}</div>
          <div className="text-xs text-muted-foreground">out of 100</div>
        </div>
      </div>
    </div>
  );
}

export default function Health() {
  const fin = useFinance();
  const { data: h, error } = useAsync(() => fin.getHealth(), [fin.state]);
  if (error && !h) return <ErrorState error={error} />;

  return (
    <>
      <PageHeader title="Financial health" description="An explainable wellness score built from five measurable factors. Every point can be traced to your own data." />
      {!h ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-80" />
          <Skeleton className="h-80 lg:col-span-2" />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardContent className="flex flex-col items-center p-6 text-center">
                <ScoreRing score={h.score} />
                <Badge tone={h.band.tone === 'positive' ? 'positive' : h.band.tone === 'negative' ? 'negative' : 'warning'} className="mt-4">
                  {h.band.label}
                </Badge>
                <p className="mt-3 max-w-xs text-xs leading-relaxed text-muted-foreground">{h.disclaimer}</p>
                <p className="mt-2 text-[11px] text-subtle-foreground">
                  Measured over {h.inputs.basis === 'complete_months' ? `${h.inputs.months.length} complete month${h.inputs.months.length === 1 ? '' : 's'} (${h.inputs.months.map((m) => monthLabel(m.month)).join(', ')})` : 'this month so far'}
                </p>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>What makes up your score</CardTitle>
                  <CardDescription>Each factor is scored 0–100, then multiplied by its weight to give the points it contributes.</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {h.metrics.map((m, i) => (
                  <div key={m.key}>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-[13.5px] font-medium">{m.label}</span>
                        <span className="text-xs text-muted-foreground">{m.display}</span>
                      </div>
                      <div className="flex items-baseline gap-3 text-xs">
                        <span className="text-subtle-foreground">weight {formatPct(m.weight)}</span>
                        <span className="tnum font-medium" style={{ color: toneColor(m.score) }}>
                          {m.score}/100
                        </span>
                        <span className="tnum w-20 text-right text-muted-foreground">
                          +{m.contribution.toFixed(1)} / {m.maxContribution} pts
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
                      <motion.div className="h-full rounded-full" style={{ background: toneColor(m.score) }} initial={{ width: 0 }} animate={{ width: `${m.score}%` }} transition={{ duration: 0.8, delay: i * 0.06 }} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-xs text-muted-foreground">
                      <span>{m.explanation}</span>
                      <span className="text-subtle-foreground">Target: {m.target}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>Score history</CardTitle>
                  <CardDescription>Recalculated at the end of each month with the data available then</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {h.history.length >= 2 ? (
                  <ScoreTrend data={h.history.map((p) => ({ ...p, label: `${monthLabel(p.month)}${p.current ? ' (now)' : ''}` }))} height={200} />
                ) : (
                  <p className="py-10 text-center text-[13px] text-muted-foreground">History appears once you have at least one complete month of transactions.</p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lightbulb className="size-4 text-primary" /> How to improve
                </CardTitle>
              </CardHeader>
              <CardContent>
                {h.suggestions.length === 0 ? (
                  <p className="text-[13px] text-muted-foreground">Every factor is in a healthy range. Keep doing what you’re doing.</p>
                ) : (
                  <ol className="space-y-3">
                    {h.suggestions.map((s, i) => (
                      <li key={s.metric} className="flex gap-3">
                        <span className="tnum grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary">{i + 1}</span>
                        <div>
                          <div className="text-[13px] font-medium">{s.label}</div>
                          <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{s.text}</div>
                          <div className="mt-1 text-[11px] text-primary">Up to +{Math.max(1, Math.round(s.impact))} points</div>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="size-4 text-info" /> How the score is calculated
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-lg border border-border bg-background-2 p-4 font-mono text-[12px] leading-relaxed text-muted-foreground">
                score = Σ factor_score × weight
                <br />
                <br />
                {h.metrics.map((m) => (
                  <div key={m.key} className="flex justify-between gap-4">
                    <span>{m.label}</span>
                    <span className="tnum">
                      {m.score} × {m.weight.toFixed(2)} = {m.contribution.toFixed(1)}
                    </span>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t border-border pt-2 font-semibold text-foreground">
                  <span>Total</span>
                  <span className="tnum">{h.score}</span>
                </div>
              </div>
              <ul className="space-y-2 text-[12.5px] leading-relaxed text-muted-foreground">
                <li><b className="font-medium text-foreground">Savings rate:</b> 0% → 0 pts, 10% → 50, 20% → 80, 30%+ → 100.</li>
                <li><b className="font-medium text-foreground">Emergency fund:</b> balance ÷ average monthly expenses. 1 month → 35, 3 → 70, 6+ → 100.</li>
                <li><b className="font-medium text-foreground">Recurring burden:</b> rent, EMIs and subscriptions as a share of income. ≤30% → 100, 40% → 75, 55% → 40, 70%+ → 0.</li>
                <li><b className="font-medium text-foreground">Consistency:</b> month-to-month variation of expenses. ≤10% → 100, 25% → 70, 50% → 30.</li>
                <li><b className="font-medium text-foreground">Obligation coverage:</b> balance ÷ obligations due in 30 days. 1× → 50, 2× → 85, 3×+ → 100.</li>
                <li className={cn('flex gap-2 rounded-lg border border-warning/20 bg-warning/5 p-2.5 text-xs')}>
                  <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />
                  This is not a credit score (like CIBIL) and not professional financial advice.
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
