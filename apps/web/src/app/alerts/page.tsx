import { redirect } from 'next/navigation';
import { AlertsBrowser } from '@/components/alerts-browser';
import { getCurrentUser } from '@/lib/current-user';

export const dynamic = 'force-dynamic';

export default async function AlertsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login?next=/alerts');
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-12">
      <p className="text-sm font-medium tracking-wide text-sky-700 uppercase">Compte</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">Alertes</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Une alerte se déclenche quand le prix de référence Cardmarket passe sous le seuil, ou
        au-dessus. La notification reste dans ce compte.
      </p>
      <AlertsBrowser />
    </main>
  );
}
