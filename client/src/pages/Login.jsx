import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Lock, ShieldCheck, Terminal } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Wordmark } from '@/components/Logo';

export default function Login() {
  const { status, signInWithGoogle, signInDev, error, firebaseConfigured, devAuthEnabled } = useAuth();
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const dest = location.state?.from?.startsWith('/app') ? location.state.from : '/app';

  useEffect(() => {
    if (status === 'signed-in') navigate(dest, { replace: true });
  }, [status, navigate, dest]);

  const google = async () => {
    setPending(true);
    try {
      await signInWithGoogle();
    } catch {
      /* error shown from context */
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-4" data-theme="dark">
      <div className="bg-grid mask-radial pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute left-1/2 top-[-20%] h-[520px] w-[720px] -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]" />
      <Link to="/" className="absolute left-5 top-5 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back
      </Link>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="surface relative w-full max-w-[400px] rounded-2xl p-7 sm:p-8">
        <Wordmark />
        <h1 className="mt-6 text-[22px] font-semibold tracking-tight">Your private dashboard</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Sign in to track your own money. Your records are stored privately and tied to your verified Google account.</p>

        <div className="mt-6 space-y-2.5">
          <Button size="lg" className="w-full" onClick={google} loading={pending || status === 'loading'} disabled={!firebaseConfigured}>
            {!(pending || status === 'loading') && <GoogleGlyph />} Continue with Google
          </Button>
          {!firebaseConfigured && (
            <p className="rounded-lg border border-warning/25 bg-warning/5 px-3 py-2 text-xs text-muted-foreground">
              Google sign-in isn’t configured on this deployment yet. Add the <code className="font-mono text-foreground">VITE_FIREBASE_*</code> variables (see README).
            </p>
          )}
          {devAuthEnabled && (
            <Button variant="outline" size="lg" className="w-full" onClick={signInDev}>
              <Terminal /> Continue in local dev mode
            </Button>
          )}
          {error && <p className="text-center text-xs text-negative">{error}</p>}
        </div>

        <div className="my-6 flex items-center gap-3 text-[11px] uppercase tracking-wider text-subtle-foreground">
          <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
        </div>
        <Button variant="secondary" size="lg" className="w-full" asChild>
          <Link to="/demo">
            Explore the live demo <ArrowRight />
          </Link>
        </Button>

        <ul className="mt-6 space-y-2 text-xs text-muted-foreground">
          <li className="flex gap-2">
            <ShieldCheck className="size-3.5 shrink-0 text-primary" /> Tokens are verified server-side with Firebase Admin.
          </li>
          <li className="flex gap-2">
            <Lock className="size-3.5 shrink-0 text-primary" /> No bank logins, card numbers or UPI PINs — ever.
          </li>
        </ul>
      </motion.div>
    </div>
  );
}

export function GoogleGlyph() {
  return (
    <svg viewBox="0 0 48 48" className="size-4" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
