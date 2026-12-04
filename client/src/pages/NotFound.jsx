import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFinance } from '@/context/FinanceContext';

export default function NotFound({ inApp }) {
  const fin = useFinance();
  const home = inApp && fin ? fin.basePath : '/';
  return (
    <div className={inApp ? 'grid place-items-center py-24' : 'grid min-h-dvh place-items-center bg-background px-4'}>
      <div className="text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-xl border border-border-strong bg-card-2">
          <Compass className="size-5 text-muted-foreground" />
        </div>
        <p className="mt-5 font-mono text-xs text-primary">404</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">This page doesn’t exist</h1>
        <p className="mt-1 text-sm text-muted-foreground">The link may be broken or the page may have moved.</p>
        <Button className="mt-6" asChild>
          <Link to={home}>{inApp ? 'Back to overview' : 'Back to home'}</Link>
        </Button>
      </div>
    </div>
  );
}
