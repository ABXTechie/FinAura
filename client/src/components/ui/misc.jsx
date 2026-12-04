import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as SliderPrimitive from '@radix-ui/react-slider';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';

export const TooltipProvider = TooltipPrimitive.Provider;
export function Tooltip({ content, children, side = 'top' }) {
  if (!content) return children;
  return (
    <TooltipPrimitive.Root delayDuration={150}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content side={side} sideOffset={6} className="z-[80] max-w-xs rounded-md border border-border-strong bg-popover px-2.5 py-1.5 text-xs leading-relaxed text-foreground shadow-xl">
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export function Switch({ className, ...props }) {
  return (
    <SwitchPrimitive.Root
      className={cn('peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-border-strong transition-colors data-[state=checked]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-4 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0.5" />
    </SwitchPrimitive.Root>
  );
}

export function Slider({ className, ...props }) {
  return (
    <SliderPrimitive.Root className={cn('relative flex h-5 w-full touch-none select-none items-center', className)} {...props}>
      <SliderPrimitive.Track className="relative h-1 w-full grow overflow-hidden rounded-full bg-border-strong">
        <SliderPrimitive.Range className="absolute h-full bg-primary" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb aria-label={props['aria-label']} className="block size-4 cursor-grab rounded-full border-2 border-primary bg-background shadow-[0_0_0_4px_var(--primary-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing" />
    </SliderPrimitive.Root>
  );
}

export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;
export function TabsList({ className, ...props }) {
  return <TabsPrimitive.List className={cn('inline-flex items-center gap-0.5 rounded-lg border border-border bg-background-2 p-0.5', className)} {...props} />;
}
export function TabsTrigger({ className, ...props }) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'inline-flex h-7 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-card-2 data-[state=active]:text-foreground data-[state=active]:shadow-[0_0_0_1px_var(--border-strong)] cursor-pointer',
        className,
      )}
      {...props}
    />
  );
}

/** Segmented control without tab panels. */
export function Segmented({ value, onChange, options, className, size = 'sm' }) {
  return (
    <div role="radiogroup" className={cn('inline-flex items-center gap-0.5 rounded-lg border border-border bg-background-2 p-0.5', className)}>
      {options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: o } : o;
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 font-medium transition-colors cursor-pointer',
              size === 'sm' ? 'h-7 text-[13px]' : 'h-8 text-sm',
              active ? 'bg-card-2 text-foreground shadow-[0_0_0_1px_var(--border-strong)]' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {opt.icon}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

const badgeTones = {
  neutral: 'bg-accent text-muted-foreground border-border',
  positive: 'bg-positive/10 text-positive border-positive/20',
  negative: 'bg-negative/10 text-negative border-negative/20',
  warning: 'bg-warning/10 text-warning border-warning/20',
  info: 'bg-info/10 text-info border-info/20',
  primary: 'bg-primary-soft text-primary border-primary/20',
};
export function Badge({ tone = 'neutral', className, ...props }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap', badgeTones[tone], className)} {...props} />;
}

export function Skeleton({ className, ...props }) {
  return <div className={cn('skeleton rounded-md', className)} {...props} />;
}

export function Kbd({ children }) {
  return <kbd className="rounded border border-border-strong bg-background-2 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">{children}</kbd>;
}
