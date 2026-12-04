import { LayoutDashboard, ArrowLeftRight, Repeat, Waves, Target, FlaskConical, HeartPulse, Sparkles, Settings } from 'lucide-react';

// Navigation grouped by what the user is trying to do. `blurb` is the one-line,
// beginner-friendly description used in the welcome guide.
export const NAV_GROUPS = [
  {
    label: 'Track',
    items: [
      { to: '', label: 'Overview', icon: LayoutDashboard, end: true, blurb: 'Your money at a glance — balance, spending and what’s coming up.' },
      { to: 'transactions', label: 'Transactions', icon: ArrowLeftRight, blurb: 'Record what you earn and spend. Everything else is built from this.' },
      { to: 'subscriptions', label: 'Subscriptions', icon: Repeat, blurb: 'Rent, Netflix, gym — bills that repeat, and what they cost per year.' },
    ],
  },
  {
    label: 'Plan',
    items: [
      { to: 'goals', label: 'Goals', icon: Target, blurb: 'Save for a trip, a laptop or an emergency fund — and see if you’ll make it.' },
      { to: 'cash-flow', label: 'Cash Flow', icon: Waves, blurb: 'See your balance day by day for the next month, and spot tight weeks early.' },
      { to: 'what-if', label: 'What-If Lab', icon: FlaskConical, badge: 'Try it', blurb: 'Test a big decision (a purchase, an EMI, saving more) before you make it.' },
    ],
  },
  {
    label: 'Understand',
    items: [
      { to: 'health', label: 'Financial Health', icon: HeartPulse, blurb: 'A simple score out of 100, with tips to improve it.' },
      { to: 'ask', label: 'Ask FinAura', icon: Sparkles, blurb: 'Ask questions about your money in plain words.' },
    ],
  },
];

export const SETTINGS_ITEM = { to: 'settings', label: 'Settings', icon: Settings, blurb: 'Profile, starting balance and preferences.' };

export const NAV = [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_ITEM];
