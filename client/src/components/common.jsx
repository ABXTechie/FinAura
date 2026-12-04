import { motion } from 'framer-motion';
import { AlertTriangle, Info, TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatINR } from '@/lib/format';
import { Logo } from './Logo';
import { Button } from './ui/button';
import { Tooltip } from './ui/misc';
import { GuideButton, PageGuide, useGuide } from './guide';

export function Money({ value, className, compact, sign, decimals, colored }) {
  const tone = colored ? (value > 0 ? 'text-positive' : value < 0 ? 'text-negative' : '') : '';
  return <span className={cn('tnum', tone, className)}>{formatINR(value, { compact, sign, decimals })}</span>;
}

/** Page title + one-line description + actions, with an optional reopenable "How this works" guide. */
export function PageHeader({ title, description, actions, eyebrow, guide }) {
  const [guideOpen, setGuideOpen] = useGuide(guide);
  return (
    <>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {eyebrow && <div className="mb-1.5 text-xs font-medium uppercase tracking-[0.14em] text-primary">{eyebrow}</div>}
          <h1 className="text-[22px] font-semibold tracking-tight sm:text-2xl">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
        </div>
        {(actions || guide) && (
          <div className="flex flex-wrap items-center gap-2">
            {guide && <GuideButton open={guideOpen} onClick={() => setGuideOpen(!guideOpen)} />}
            {actions}
          </div>
        )}
      </div>
      {guide && <PageGuide id={guide} open={guideOpen} onClose={() => setGuideOpen(false)} />}
    </>
  );
}

export function InfoHint({ children }) {
  return (
    <Tooltip content={children}>
      <button type="button" className="inline-flex cursor-help text-subtle-foreground hover:text-muted-foreground" aria-label="More information">
        <Info className="size-3.5" />
      </button>
    </Tooltip>
  );
}

/** Headline figure tile. */
export function StatTile({ label, value, hint, delta, deltaLabel, icon: Icon, tone, children, className, invertDelta }) {
  const good = delta == null ? null : invertDelta ? delta < 0 : delta > 0;
  return (
    <div className={cn('surface relative overflow-hidden rounded-xl p-4 sm:p-5', className)}>
      <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        {Icon && <Icon className="size-3.5" />}
        <span>{label}</span>
        {hint && <InfoHint>{hint}</InfoHint>}
      </div>
      <div className={cn('mt-2 font-figure text-[19px] font-semibold sm:text-[26px]', tone === 'negative' && 'text-negative', tone === 'positive' && 'text-positive')}>{value}</div>
      {delta != null && (
        <div className="mt-1.5 flex items-center gap-1.5 text-xs">
          <span className={cn('inline-flex items-center gap-0.5 font-medium', good ? 'text-positive' : 'text-negative')}>
            {delta >= 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
            {Math.abs(delta * 100).toFixed(0)}%
          </span>
          <span className="text-subtle-foreground">{deltaLabel}</span>
        </div>
      )}
      {children}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong px-6 py-12 text-center', className)}>
      {Icon && (
        <div className="mb-4 grid size-11 place-items-center rounded-xl border border-border-strong bg-card-2">
          <Icon className="size-5 text-muted-foreground" />
        </div>
      )}
      <h3 className="text-sm font-medium">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-negative/25 bg-negative/5 px-6 py-10 text-center">
      <AlertTriangle className="size-5 text-negative" />
      <div>
        <p className="text-sm font-medium">Something went wrong</p>
        <p className="mt-1 text-[13px] text-muted-foreground">{error?.message || String(error)}</p>
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function FullScreenLoader({ label = 'Loading' }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.6, repeat: Infinity }}>
          <Logo className="size-9" />
        </motion.div>
        <p className="text-[13px] text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

export function PageTransition({ children }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}

export function SectionTitle({ children, action, className }) {
  return (
    <div className={cn('mb-3 flex items-center justify-between gap-3', className)}>
      <h2 className="text-sm font-medium text-foreground">{children}</h2>
      {action}
    </div>
  );
}

export const toneClass = { positive: 'text-positive', negative: 'text-negative', warning: 'text-warning', neutral: 'text-muted-foreground', info: 'text-info' };
