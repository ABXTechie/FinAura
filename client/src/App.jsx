import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DemoFinanceProvider, ApiFinanceProvider } from './context/FinanceContext';
import { TooltipProvider } from './components/ui/misc';
import AppShell from './components/layout/AppShell';
import { FullScreenLoader } from './components/common';

const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Overview = lazy(() => import('./pages/app/Overview'));
const Transactions = lazy(() => import('./pages/app/Transactions'));
const Subscriptions = lazy(() => import('./pages/app/Subscriptions'));
const CashFlow = lazy(() => import('./pages/app/CashFlow'));
const WhatIf = lazy(() => import('./pages/app/WhatIf'));
const Goals = lazy(() => import('./pages/app/Goals'));
const Health = lazy(() => import('./pages/app/Health'));
const Assistant = lazy(() => import('./pages/app/Assistant'));
const Settings = lazy(() => import('./pages/app/Settings'));

function appRoutes() {
  return (
    <>
      <Route index element={<Overview />} />
      <Route path="transactions" element={<Transactions />} />
      <Route path="subscriptions" element={<Subscriptions />} />
      <Route path="cash-flow" element={<CashFlow />} />
      <Route path="goals" element={<Goals />} />
      <Route path="what-if" element={<WhatIf />} />
      <Route path="health" element={<Health />} />
      <Route path="ask" element={<Assistant />} />
      <Route path="settings" element={<Settings />} />
      <Route path="*" element={<NotFound inApp />} />
    </>
  );
}

function RequireAuth({ children }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullScreenLoader label="Securing your session…" />;
  if (status !== 'signed-in') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <TooltipProvider>
        <Suspense fallback={<FullScreenLoader />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route
              path="/demo"
              element={
                <DemoFinanceProvider>
                  <AppShell />
                </DemoFinanceProvider>
              }
            >
              {appRoutes()}
            </Route>
            <Route
              path="/app"
              element={
                <RequireAuth>
                  <ApiFinanceProvider>
                    <AppShell />
                  </ApiFinanceProvider>
                </RequireAuth>
              }
            >
              {appRoutes()}
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        <Toaster theme="dark" position="bottom-right" toastOptions={{ style: { background: 'var(--popover)', border: '1px solid var(--border-strong)', color: 'var(--foreground)' } }} />
      </TooltipProvider>
    </AuthProvider>
  );
}
