import { cn } from '@/lib/utils';

export function Logo({ className }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-7', className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--card-2)" stroke="var(--border-strong)" />
      <path d="M7 22.5c3.2-.2 5.3-2.4 6.7-5.6 1.6-3.6 3.6-7.4 11.3-8.4" fill="none" stroke="var(--primary)" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="25" cy="8.5" r="2.4" fill="var(--primary)" />
    </svg>
  );
}

export function Wordmark({ className }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <Logo />
      <span className="text-[15px] font-semibold tracking-tight">
        Fin<span className="text-primary">Aura</span>
      </span>
    </span>
  );
}
