import { LayoutDashboard, ArrowLeftRight, Repeat, Waves, Target, FlaskConical, HeartPulse, Sparkles, Settings } from 'lucide-react';

export const NAV = [
  { to: '', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: 'subscriptions', label: 'Subscriptions', icon: Repeat },
  { to: 'cash-flow', label: 'Cash Flow', icon: Waves },
  { to: 'goals', label: 'Goals', icon: Target },
  { to: 'what-if', label: 'What-If Lab', icon: FlaskConical, badge: 'Signature' },
  { to: 'health', label: 'Financial Health', icon: HeartPulse },
  { to: 'ask', label: 'Ask FinAura', icon: Sparkles },
  { to: 'settings', label: 'Settings', icon: Settings },
];
