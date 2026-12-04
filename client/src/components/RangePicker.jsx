import { Input } from './ui/input';
import { Segmented } from './ui/misc';

export const RANGE_OPTIONS = [
  { value: 'this_month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: 'last_3_months', label: '3 months' },
  { value: 'custom', label: 'Custom' },
];

export function RangePicker({ preset, custom, onChange, today }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented value={preset} onChange={(p) => onChange({ preset: p, custom: p === 'custom' ? custom?.from ? custom : { from: today.slice(0, 8) + '01', to: today } : custom })} options={RANGE_OPTIONS} />
      {preset === 'custom' && (
        <div className="flex items-center gap-1.5">
          <Input type="date" aria-label="From date" className="h-8 w-[140px] text-[13px]" value={custom?.from || ''} max={custom?.to || today} onChange={(e) => onChange({ preset, custom: { ...custom, from: e.target.value } })} />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="date" aria-label="To date" className="h-8 w-[140px] text-[13px]" value={custom?.to || ''} min={custom?.from} onChange={(e) => onChange({ preset, custom: { ...custom, to: e.target.value } })} />
        </div>
      )}
    </div>
  );
}
