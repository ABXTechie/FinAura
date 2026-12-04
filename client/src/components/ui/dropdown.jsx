import * as DM from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';

export const DropdownMenu = DM.Root;
export const DropdownMenuTrigger = DM.Trigger;
export function DropdownMenuContent({ className, align = 'end', ...props }) {
  return (
    <DM.Portal>
      <DM.Content align={align} sideOffset={6} className={cn('z-[70] min-w-44 rounded-lg border border-border-strong bg-popover p-1 shadow-2xl shadow-black/40', className)} {...props} />
    </DM.Portal>
  );
}
export function DropdownMenuItem({ className, destructive, ...props }) {
  return (
    <DM.Item
      className={cn(
        'flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent [&_svg]:size-4 [&_svg]:text-muted-foreground',
        destructive && 'text-negative [&_svg]:text-negative',
        className,
      )}
      {...props}
    />
  );
}
export function DropdownMenuLabel({ className, ...props }) {
  return <DM.Label className={cn('px-2 py-1.5 text-xs text-muted-foreground', className)} {...props} />;
}
export const DropdownMenuSeparator = (props) => <DM.Separator className="my-1 h-px bg-border" {...props} />;
