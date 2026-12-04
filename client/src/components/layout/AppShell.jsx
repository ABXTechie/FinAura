import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as Popover from '@radix-ui/react-popover';
import { Bell, ChevronsLeft, ChevronsRight, LogOut, Menu, RotateCcw, Search, Settings as SettingsIcon, X, CalendarClock, AlertTriangle, HelpCircle, LogIn } from 'lucide-react';
import { expandScheduled, forecast } from '@shared/engine/forecast.js';
import { balanceAsOf } from '@shared/engine/analytics.js';
import { addDays, diffDays } from '@shared/engine/dates.js';
import { useFinance } from '@/context/FinanceContext';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { formatINR, relativeDays } from '@/lib/format';
import { Wordmark, Logo } from '../Logo';
import { Button } from '../ui/button';
import { Badge, Tooltip } from '../ui/misc';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown';
import { FullScreenLoader, ErrorState } from '../common';
import { NAV_GROUPS, SETTINGS_ITEM } from './nav';
import { WelcomeGuide, useWelcome } from '../guide';

function NavItem({ item, collapsed, basePath, onNavigate }) {
  const link = (
    <NavLink
      to={item.to ? `${basePath}/${item.to}` : basePath}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group relative flex h-9 items-center gap-3 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors',
          isActive ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
          collapsed && 'justify-center px-0',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="nav-active" className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-primary" />}
          <item.icon className={cn('size-[17px] shrink-0', isActive ? 'text-primary' : '')} />
          {!collapsed && <span className="truncate">{item.label}</span>}
          {!collapsed && item.badge && <span className="ml-auto rounded-full bg-primary-soft px-1.5 py-px text-[10px] font-medium text-primary">{item.badge}</span>}
        </>
      )}
    </NavLink>
  );
  return collapsed ? (
    <Tooltip content={`${item.label} — ${item.blurb}`} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

/** Navigation grouped by intent (Track / Plan / Understand) so first-time users know where to go. */
function SidebarNav({ collapsed, basePath, onNavigate }) {
  return (
    <nav className="flex flex-col gap-4" aria-label="Main">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          {collapsed ? <div className="mx-3 mb-2 h-px bg-border" /> : <div className="mb-1 px-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-subtle-foreground">{group.label}</div>}
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <NavItem key={item.label} item={item} collapsed={collapsed} basePath={basePath} onNavigate={onNavigate} />
            ))}
          </div>
        </div>
      ))}
      <div>
        {collapsed && <div className="mx-3 mb-2 h-px bg-border" />}
        <NavItem item={SETTINGS_ITEM} collapsed={collapsed} basePath={basePath} onNavigate={onNavigate} />
      </div>
    </nav>
  );
}

function useNotifications() {
  const { state, today, ready } = useFinance();
  return useMemo(() => {
    if (!ready) return [];
    const items = expandScheduled({ recurring: state.recurring, events: state.events, from: today, to: addDays(today, 7) });
    const fc = forecast({
      currentBalance: balanceAsOf(state.account.openingBalance, state.transactions, today),
      today,
      horizonDays: 30,
      recurring: state.recurring,
      events: state.events,
      transactions: state.transactions,
      lowBalanceThreshold: state.settings?.lowBalanceThreshold ?? 5000,
    });
    const out = fc.warnings.slice(0, 2).map((w) => ({ id: `w-${w.from}`, tone: w.type === 'negative' ? 'negative' : 'warning', icon: AlertTriangle, title: w.type === 'negative' ? 'Balance may go negative' : 'Low balance ahead', body: w.message, to: 'cash-flow' }));
    for (const i of items.slice(0, 8)) {
      out.push({
        id: `${i.sourceId}-${i.date}`,
        tone: i.amount > 0 ? 'positive' : 'neutral',
        icon: CalendarClock,
        title: `${i.title}`,
        body: `${i.amount > 0 ? 'Expected' : 'Due'} ${relativeDays(diffDays(today, i.date)).toLowerCase()} · ${formatINR(Math.abs(i.amount))}`,
        to: i.kind === 'recurring' ? 'subscriptions' : 'cash-flow',
      });
    }
    return out;
  }, [state, today, ready]);
}

function Notifications({ basePath }) {
  const items = useNotifications();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const urgent = items.filter((i) => i.tone === 'negative' || i.tone === 'warning').length;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Notifications (${items.length})`} className="relative">
          <Bell />
          {items.length > 0 && <span className={cn('absolute right-2 top-2 size-1.5 rounded-full', urgent ? 'bg-negative' : 'bg-primary')} />}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className="z-[70] w-[340px] rounded-xl border border-border-strong bg-popover shadow-2xl shadow-black/50">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="text-sm font-medium">Next 7 days</span>
            <Badge tone="neutral">{items.length}</Badge>
          </div>
          <div className="max-h-96 overflow-y-auto p-1.5 scrollbar-thin">
            {items.length === 0 && <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">Nothing due in the next week.</p>}
            {items.map((n) => (
              <button
                key={n.id}
                onClick={() => {
                  setOpen(false);
                  navigate(`${basePath}/${n.to}`);
                }}
                className="flex w-full cursor-pointer items-start gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-accent"
              >
                <n.icon className={cn('mt-0.5 size-4 shrink-0', n.tone === 'negative' ? 'text-negative' : n.tone === 'warning' ? 'text-warning' : n.tone === 'positive' ? 'text-positive' : 'text-muted-foreground')} />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{n.title}</span>
                  <span className="block text-xs text-muted-foreground">{n.body}</span>
                </span>
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function UserMenu({ onHelp }) {
  const fin = useFinance();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const isDemo = fin.mode === 'demo';
  const name = isDemo ? fin.state.profile?.name : fin.user?.name || fin.user?.email || 'You';
  const email = isDemo ? 'Demo profile · fictional data' : fin.user?.email;
  const pic = !isDemo && fin.user?.profilePicture;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex cursor-pointer items-center gap-2 rounded-full p-0.5 pr-1 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Account menu">
          {pic ? (
            <img src={pic} alt="" referrerPolicy="no-referrer" className="size-8 rounded-full border border-border-strong" />
          ) : (
            <span className="grid size-8 place-items-center rounded-full border border-border-strong bg-gradient-to-br from-primary/25 to-primary/5 text-xs font-semibold text-primary">
              {(name || 'U').split(' ').map((p) => p[0]).slice(0, 2).join('')}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <DropdownMenuLabel>
          <div className="truncate text-sm font-medium text-foreground">{name}</div>
          <div className="truncate">{email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onHelp}>
          <HelpCircle /> How FinAura works
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate(`${fin.basePath}/settings`)}>
          <SettingsIcon /> Settings
        </DropdownMenuItem>
        {isDemo ? (
          <>
            <DropdownMenuItem onSelect={() => fin.resetDemo()}>
              <RotateCcw /> Reset demo data
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate('/login')}>
              <LogIn /> Use my own data
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem
            onSelect={async () => {
              await signOut();
              navigate('/');
            }}
          >
            <LogOut /> Sign out
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SearchBox({ basePath, className, id = "global-search", onDone }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState('');
  useEffect(() => {
    const onKey = (e) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !/input|textarea/i.test(document.activeElement?.tagName))) {
        e.preventDefault();
        document.getElementById('global-search')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <form
      role="search"
      className={cn('relative', className)}
      onSubmit={(e) => {
        e.preventDefault();
        navigate(`${basePath}/transactions?q=${encodeURIComponent(q.trim())}`, { replace: location.pathname.endsWith('/transactions') });
        onDone?.();
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" />
      <input
        id={id}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search transactions…"
        aria-label="Search transactions"
        className="h-9 w-full rounded-lg border border-border bg-background-2 pl-9 pr-12 text-sm placeholder:text-subtle-foreground focus:border-primary/40 focus:outline-none focus:ring-2 focus:ring-ring/30"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-border-strong px-1.5 font-mono text-[10px] text-subtle-foreground">/</kbd>
    </form>
  );
}

function DemoBanner() {
  const { modified, resetDemo } = useFinance();
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-primary/15 bg-primary-soft px-4 py-1.5 text-center text-xs">
      <span className="inline-flex items-center gap-1.5 font-semibold tracking-wide text-primary">
        <span className="relative flex size-1.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
          <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
        </span>
        DEMO MODE
      </span>
      <span className="text-muted-foreground">You’re exploring with sample data. Try anything; changes stay in this tab.</span>
      {modified && (
        <button onClick={resetDemo} className="inline-flex cursor-pointer items-center gap-1 font-medium text-foreground underline-offset-2 hover:underline">
          <RotateCcw className="size-3" /> Reset
        </button>
      )}
      <Link to="/login" className="font-medium text-primary underline-offset-2 hover:underline">
        Use my own data →
      </Link>
    </div>
  );
}

export default function AppShell() {
  const fin = useFinance();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('finaura-sidebar') === '1');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useWelcome();
  useEffect(() => {
    localStorage.setItem('finaura-sidebar', collapsed ? '1' : '0');
  }, [collapsed]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  if (!fin.ready && !fin.error) return <FullScreenLoader label="Loading your finances…" />;

  return (
    <div className="min-h-dvh bg-background">
      {fin.mode === 'demo' && <DemoBanner />}
      <div className="flex">
        {/* Desktop sidebar */}
        <aside
          className={cn(
            'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-background-2/60 transition-[width] duration-200 lg:flex',
            collapsed ? 'w-[64px]' : 'w-[244px]',
          )}
        >
          <div className={cn('flex h-14 items-center border-b border-border px-4', collapsed && 'justify-center px-0')}>
            <Link to={fin.basePath} aria-label="FinAura home">
              {collapsed ? <Logo /> : <Wordmark />}
            </Link>
          </div>
          <div className="flex-1 overflow-y-auto p-2.5 scrollbar-thin">
            <SidebarNav collapsed={collapsed} basePath={fin.basePath} />
          </div>
          <div className="border-t border-border p-2.5">
            <button
              onClick={() => setWelcomeOpen(true)}
              className={cn('mb-1 flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground', collapsed && 'justify-center px-0')}
              aria-label="How FinAura works"
            >
              <HelpCircle className="size-4" />
              {!collapsed && 'How FinAura works'}
            </button>
            <button
              onClick={() => setCollapsed((c) => !c)}
              className={cn('flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground', collapsed && 'justify-center px-0')}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
              {!collapsed && 'Collapse'}
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-xl sm:px-6">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu />
            </Button>
            <Link to={fin.basePath} className="lg:hidden" aria-label="FinAura home">
              <Logo />
            </Link>
            <SearchBox basePath={fin.basePath} className="hidden max-w-sm flex-1 md:block" />
            <div className="ml-auto flex items-center gap-1.5">
              {fin.mode === 'demo' && (
                <Badge tone="primary" className="hidden sm:inline-flex">
                  Demo
                </Badge>
              )}
              <Notifications basePath={fin.basePath} />
              <UserMenu onHelp={() => setWelcomeOpen(true)} />
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {fin.error && !fin.ready ? (
              <ErrorState error={fin.error} onRetry={fin.refresh} />
            ) : (
              // Enter-only transition: an exit animation would render the next route inside the
              // leaving page first, mounting it twice and consuming one-shot URL parameters.
              <motion.div key={location.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
                <Outlet />
              </motion.div>
            )}
          </main>
        </div>
      </div>

      <WelcomeGuide basePath={fin.basePath} open={welcomeOpen} onOpenChange={setWelcomeOpen} />

      {/* Mobile navigation drawer */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 lg:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col border-r border-border-strong bg-background-2 p-3 data-[state=open]:animate-[fade-in_150ms_ease-out] lg:hidden">
            <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Main navigation</DialogPrimitive.Description>
            <div className="mb-3 flex items-center justify-between px-1">
              <Wordmark />
              <DialogPrimitive.Close className="rounded-md p-1.5 text-muted-foreground hover:bg-accent" aria-label="Close menu">
                <X className="size-4" />
              </DialogPrimitive.Close>
            </div>
            <SearchBox basePath={fin.basePath} className="mb-3" id="mobile-search" onDone={() => setMobileOpen(false)} />
            <SidebarNav basePath={fin.basePath} onNavigate={() => setMobileOpen(false)} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
