import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, HelpCircle, Lightbulb, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent } from './ui/dialog';
import { Button } from './ui/button';
import { NAV_GROUPS } from './layout/nav';

// Plain-language guidance for every page: what it is for, and how to use it in three steps.
export const PAGE_GUIDES = {
  overview: {
    what: 'Your money at a glance: what you have, what came in and went out, and what’s coming up.',
    steps: ['Read the summary at the top to see how much is free to spend.', 'Switch the period (this month, last month…) to compare.', 'Add a transaction whenever you earn or spend.'],
  },
  transactions: {
    what: 'A list of everything you’ve earned and spent. Every other page is built from it.',
    steps: ['Tap “Add transaction” for each income or expense.', 'Type the shop name and FinAura picks the category for you.', 'Use search and filters to find anything, or tap ⋯ to edit or delete.'],
  },
  subscriptions: {
    what: 'Bills that repeat — rent, Netflix, gym, phone — and what they cost you per month and per year.',
    steps: ['Add each repeating payment once, with how often it renews.', 'Check “Renewing soon” so nothing surprises you.', 'Tap a payment to pause it, cancel it, or test cancelling it.'],
  },
  cashflow: {
    what: 'A day-by-day estimate of your balance, so you can see a tight week before it happens.',
    steps: ['Add your salary and big bills under “Scheduled”, so FinAura knows when money moves.', 'Look at the chart: the dashed line is the estimate.', 'Watch for warnings — they mean your balance may run low.'],
  },
  goals: {
    what: 'Save for things that matter — an emergency fund, a trip, a laptop — and see if you’ll make it in time.',
    steps: ['Create a goal with a target amount and (optionally) a date.', 'Tap “Add money” whenever you set money aside.', 'FinAura tells you how much to save each month and whether you can afford it.'],
  },
  whatif: {
    what: 'Try a decision before you make it. FinAura shows how it would change your balance over the next few months.',
    steps: ['Pick a decision, like “Buy a ₹60,000 laptop”.', 'Adjust the amount and date.', 'Read the verdict, then save it to compare with other ideas.'],
  },
  health: {
    what: 'A simple score out of 100 for how healthy your finances are, with the reasons behind it.',
    steps: ['Look at your score and its label.', 'See which of the five factors is pulling it down.', 'Follow the tips to improve it.'],
  },
  ask: {
    what: 'Ask questions about your money in plain words. FinAura calculates the answer from your own data.',
    steps: ['Tap a suggested question, or type your own.', 'Read the key numbers at the top of each answer.', 'Ask a follow-up any time.'],
  },
  settings: {
    what: 'Your profile, starting balance and preferences.',
    steps: ['Set your opening balance so every figure is right.', 'Choose a low-balance warning level.', 'Manage or delete your data here.'],
  },
};

const storeKey = (id) => `finaura-guide-hidden-${id}`;

export function useGuide(id) {
  const [open, setOpen] = useState(() => (id ? localStorage.getItem(storeKey(id)) !== '1' : false));
  const set = (v) => {
    setOpen(v);
    if (id) localStorage.setItem(storeKey(id), v ? '0' : '1');
  };
  return [open, set];
}

export function GuideButton({ onClick, open }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick} aria-expanded={open} className="text-muted-foreground">
      <HelpCircle /> {open ? 'Hide guide' : 'How this works'}
    </Button>
  );
}

export function PageGuide({ id, open, onClose }) {
  const g = PAGE_GUIDES[id];
  if (!g) return null;
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
          <div className="mb-6 rounded-xl border border-primary/20 bg-primary-soft p-4 sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex gap-3">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" />
                <p className="text-sm text-foreground">{g.what}</p>
              </div>
              <button onClick={onClose} className="shrink-0 cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Hide guide">
                <X className="size-4" />
              </button>
            </div>
            <ol className="mt-3 grid gap-2 pl-7 sm:grid-cols-3">
              {g.steps.map((s, i) => (
                <li key={s} className="flex gap-2 text-[13px] text-muted-foreground">
                  <span className="tnum grid size-5 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Collapsible "more details" section, closed by default, to keep pages calm. */
export function Disclosure({ title, hint, children, defaultOpen = false, className }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cn('rounded-xl border border-border', className)}>
      <button onClick={() => setOpen((o) => !o)} className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left" aria-expanded={open}>
        <span>
          <span className="block text-[13.5px] font-medium">{title}</span>
          {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
        </span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
            <div className="border-t border-border p-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const WELCOME_KEY = 'finaura-welcome-seen';

/** First-visit tour: what each part of FinAura is for, in one line each. */
export function WelcomeGuide({ basePath, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Welcome to FinAura" description="Here’s what each part does. You can reopen this any time from “How FinAura works”." className="max-w-xl">
        <div className="space-y-5 p-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">{group.label}</div>
              <ul className="space-y-1">
                {group.items.map((item) => (
                  <li key={item.label}>
                    <Link to={item.to ? `${basePath}/${item.to}` : basePath} onClick={() => onOpenChange(false)} className="flex items-start gap-3 rounded-lg px-2 py-2 hover:bg-accent">
                      <item.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <span>
                        <span className="block text-[13.5px] font-medium">{item.label}</span>
                        <span className="block text-xs text-muted-foreground">{item.blurb}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="flex justify-end">
            <Button onClick={() => onOpenChange(false)}>Got it</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function useWelcome() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (localStorage.getItem(WELCOME_KEY) !== '1') {
      const t = setTimeout(() => setOpen(true), 400);
      return () => clearTimeout(t);
    }
    return undefined;
  }, []);
  const change = (v) => {
    setOpen(v);
    if (!v) localStorage.setItem(WELCOME_KEY, '1');
  };
  return [open, change];
}
