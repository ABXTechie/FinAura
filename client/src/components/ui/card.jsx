import { cn } from '@/lib/utils';

export function Card({ className, ...props }) {
  return <div className={cn('surface rounded-xl', className)} {...props} />;
}
export function CardHeader({ className, ...props }) {
  return <div className={cn('flex items-start justify-between gap-4 p-5 pb-0', className)} {...props} />;
}
export function CardTitle({ className, ...props }) {
  return <h3 className={cn('text-sm font-medium text-foreground', className)} {...props} />;
}
export function CardDescription({ className, ...props }) {
  return <p className={cn('text-[13px] text-muted-foreground mt-1', className)} {...props} />;
}
export function CardContent({ className, ...props }) {
  return <div className={cn('p-5', className)} {...props} />;
}
