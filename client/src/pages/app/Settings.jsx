import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Database, Download, KeyRound, LogOut, Lock, Monitor, Moon, RotateCcw, ShieldCheck, Sun, Trash2, UserRound } from 'lucide-react';
import { useFinance } from '@/context/FinanceContext';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/useTheme';
import { formatDate, formatINR } from '@/lib/format';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge, Segmented } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { PageHeader } from '@/components/common';
import { AmountInput } from '@/components/forms/FormKit';

function Section({ icon: Icon, title, description, children, action }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-border-strong bg-card-2">
            <Icon className="size-4 text-muted-foreground" />
          </span>
          <div>
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default function Settings() {
  const fin = useFinance();
  const { signOut, isDev } = useAuth();
  const navigate = useNavigate();
  const [theme, setTheme] = useTheme();
  const isDemo = fin.mode === 'demo';
  const [name, setName] = useState('');
  const [account, setAccount] = useState({ accountName: '', accountType: 'savings', openingBalance: '' });
  const [threshold, setThreshold] = useState('');
  const [saving, setSaving] = useState(null);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    setName(isDemo ? fin.state.profile?.name || '' : fin.user?.name || '');
    setAccount({ accountName: fin.state.account.accountName || '', accountType: fin.state.account.accountType || 'savings', openingBalance: String(fin.state.account.openingBalance ?? 0) });
    setThreshold(String(fin.state.settings?.lowBalanceThreshold ?? 5000));
  }, [fin.state.account, fin.state.settings, fin.state.profile, fin.user, isDemo]);

  const run = async (key, fn, msg) => {
    setSaving(key);
    try {
      await fn();
      if (msg) toast.success(msg);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(null);
    }
  };

  const changeTheme = (t) => {
    setTheme(t);
    if (!isDemo) fin.updateSettings({ theme: t }).catch(() => {});
  };

  const dangerous = {
    demoReset: { title: 'Restore the original demo data?', description: 'All changes you made in this tab will be discarded.', label: 'Restore demo', destructive: false, fn: () => fin.resetDemo(), done: 'Demo data restored' },
    demoClear: { title: 'Clear all demo data?', description: 'Removes every demo transaction, payment, event and scenario from this tab so you can try FinAura from a blank slate. You can restore the demo afterwards.', label: 'Clear demo data', fn: () => fin.deleteAllData(), done: 'Demo data cleared' },
    deleteData: { title: 'Delete all your financial data?', description: 'Permanently deletes every transaction, recurring payment, scheduled event, scenario and monthly snapshot in your account, and resets your opening balance. Your sign-in stays. This cannot be undone.', label: 'Delete my data', fn: () => fin.deleteAllData(), done: 'All financial data deleted' },
    deleteAccount: {
      title: 'Delete your FinAura account?',
      description: 'Permanently deletes your profile and all financial data from FinAura, then signs you out. This cannot be undone.',
      label: 'Delete account',
      fn: async () => {
        await fin.deleteAccount();
        await signOut();
        navigate('/');
      },
      done: 'Account deleted',
    },
  };
  const active = confirm && dangerous[confirm];

  return (
    <>
      <PageHeader guide="settings" title="Settings" description={isDemo ? 'Explore the settings with demo data. Changes stay in this browser tab.' : 'Manage your profile, account, preferences and data.'} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Section icon={UserRound} title="Profile" description={isDemo ? 'Fictional demo profile' : 'From your Google account'}>
          <div className="flex items-center gap-4">
            {!isDemo && fin.user?.profilePicture ? (
              <img src={fin.user.profilePicture} alt="" referrerPolicy="no-referrer" className="size-14 rounded-full border border-border-strong" />
            ) : (
              <span className="grid size-14 place-items-center rounded-full border border-border-strong bg-primary-soft text-lg font-semibold text-primary">{(name || 'U').slice(0, 1)}</span>
            )}
            <div className="min-w-0 flex-1 space-y-3">
              <Field label="Display name">
                <div className="flex gap-2">
                  <Input value={name} onChange={(e) => setName(e.target.value)} disabled={isDemo} maxLength={120} aria-label="Display name" />
                  {!isDemo && (
                    <Button variant="secondary" loading={saving === 'name'} disabled={!name.trim() || name === fin.user?.name} onClick={() => run('name', () => fin.updateSettings({ name: name.trim() }), 'Name updated')}>
                      Save
                    </Button>
                  )}
                </div>
              </Field>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
            <div className="rounded-lg border border-border bg-background-2 p-3">
              <dt className="text-xs text-muted-foreground">Email</dt>
              <dd className="mt-0.5 truncate">{isDemo ? fin.state.profile.email : fin.user?.email || '—'}</dd>
            </div>
            <div className="rounded-lg border border-border bg-background-2 p-3">
              <dt className="text-xs text-muted-foreground">Sign-in</dt>
              <dd className="mt-0.5">{isDemo ? 'None (demo)' : isDev ? 'Local development mode' : 'Google'}</dd>
            </div>
            {!isDemo && fin.user?.createdAt && (
              <div className="col-span-2 rounded-lg border border-border bg-background-2 p-3">
                <dt className="text-xs text-muted-foreground">Member since</dt>
                <dd className="mt-0.5">{formatDate(fin.user.createdAt.slice(0, 10), { withYear: true })}</dd>
              </div>
            )}
          </dl>
        </Section>

        <Section icon={Database} title="Account & balance" description="Your opening balance anchors every balance, forecast and score.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Account name">
              <Input value={account.accountName} onChange={(e) => setAccount((a) => ({ ...a, accountName: e.target.value }))} maxLength={80} aria-label="Account name" />
            </Field>
            <Field label="Account type">
              <Select
                value={account.accountType}
                onValueChange={(v) => setAccount((a) => ({ ...a, accountType: v }))}
                options={[{ value: 'savings', label: 'Savings' }, { value: 'current', label: 'Current' }, { value: 'cash', label: 'Cash' }, { value: 'wallet', label: 'Wallet' }, { value: 'other', label: 'Other' }]}
                aria-label="Account type"
              />
            </Field>
            <Field label="Opening balance" hint="The balance before your first recorded transaction." className="sm:col-span-2">
              <AmountInput value={account.openingBalance} min={undefined} onChange={(e) => setAccount((a) => ({ ...a, openingBalance: e.target.value }))} aria-label="Opening balance" />
            </Field>
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              loading={saving === 'account'}
              disabled={!account.accountName.trim() || !Number.isFinite(Number(account.openingBalance)) || account.openingBalance === ''}
              onClick={() => run('account', () => fin.updateAccount({ accountName: account.accountName.trim(), accountType: account.accountType, openingBalance: Number(account.openingBalance) }), 'Account updated')}
            >
              Save account
            </Button>
          </div>
        </Section>

        <Section icon={Monitor} title="Preferences">
          <div className="space-y-5">
            <Field label="Theme">
              <Segmented
                value={theme}
                onChange={changeTheme}
                options={[
                  { value: 'dark', label: 'Dark', icon: <Moon className="size-3.5" /> },
                  { value: 'light', label: 'Light', icon: <Sun className="size-3.5" /> },
                  { value: 'system', label: 'System', icon: <Monitor className="size-3.5" /> },
                ]}
              />
            </Field>
            <Field label="Currency" hint="FinAura currently supports Indian Rupees with Indian digit grouping (₹1,23,456).">
              <Select value="INR" onValueChange={() => {}} options={[{ value: 'INR', label: '₹ Indian Rupee (INR)' }]} aria-label="Currency" />
            </Field>
            <Field label="Low-balance warning threshold" hint={`You’ll be warned when a projected balance falls below ${formatINR(Number(threshold) || 0)}.`}>
              <div className="flex gap-2">
                <AmountInput value={threshold} onChange={(e) => setThreshold(e.target.value)} aria-label="Low-balance threshold" />
                <Button variant="secondary" loading={saving === 'threshold'} disabled={!(Number(threshold) >= 0) || threshold === ''} onClick={() => run('threshold', () => fin.updateSettings({ lowBalanceThreshold: Number(threshold) }), 'Threshold updated')}>
                  Save
                </Button>
              </div>
            </Field>
          </div>
        </Section>

        <Section icon={Lock} title="Privacy & security">
          <ul className="space-y-2.5 text-[13px] text-muted-foreground">
            {[
              [ShieldCheck, 'Every request is verified with a Firebase ID token; your records are scoped to your verified account on the server.'],
              [KeyRound, 'FinAura never asks for bank credentials, card numbers, UPI PINs or OTPs, and has no bank connection.'],
              [Database, 'AI explanations receive only computed summaries for your question — never your raw records or database access.'],
              [Download, 'The public demo runs on fictional data in your browser and never touches real accounts.'],
            ].map(([Icon, text]) => (
              <li key={text} className="flex gap-2.5">
                <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
                {text}
              </li>
            ))}
          </ul>
        </Section>

        <Card className="border-negative/20 lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Data controls</CardTitle>
              <CardDescription>{isDemo ? 'Manage this tab’s demo data.' : 'Export-free and irreversible actions. Proceed carefully.'}</CardDescription>
            </div>
            {isDemo && fin.modified && <Badge tone="warning">Demo modified</Badge>}
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {isDemo ? (
              <>
                <Button variant="secondary" onClick={() => setConfirm('demoReset')}>
                  <RotateCcw /> Restore original demo data
                </Button>
                <Button variant="destructive" onClick={() => setConfirm('demoClear')}>
                  <Trash2 /> Clear demo data
                </Button>
                <Button variant="outline" onClick={() => navigate('/login')}>
                  Use my own data instead
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await signOut();
                    navigate('/');
                  }}
                >
                  <LogOut /> Sign out
                </Button>
                <Button variant="destructive" onClick={() => setConfirm('deleteData')}>
                  <Trash2 /> Delete financial data
                </Button>
                <Button variant="destructive" onClick={() => setConfirm('deleteAccount')}>
                  <Trash2 /> Delete account
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={!!active}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={active?.title}
        description={active?.description}
        confirmLabel={active?.label}
        destructive={active?.destructive !== false}
        loading={saving === 'danger'}
        onConfirm={() =>
          run('danger', async () => {
            await active.fn();
            setConfirm(null);
          }, active.done)
        }
      />
    </>
  );
}
