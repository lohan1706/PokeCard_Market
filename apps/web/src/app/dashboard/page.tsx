import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LogoutButton } from '@/components/logout-button';
import { getCurrentUser } from '@/lib/current-user';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login?next=/dashboard');
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <p className="eyebrow">Espace personnel</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">Tableau de bord</h1>
      <p className="mt-4 text-lg text-zinc-300">{user.displayName}</p>
      <p className="text-zinc-400">{user.email}</p>
      <p className="mt-2 text-sm text-zinc-500">
        Rôle : {user.role === 'ADMIN' ? 'Administrateur' : 'Collectionneur'}
      </p>
      <div className="mt-8 flex items-center gap-3">
        {user.role === 'ADMIN' ? (
          <Link
            href="/admin"
            className="btn text-sm"
          >
            Administration
          </Link>
        ) : null}
        <Link
          href="/collection"
          className="btn-ghost text-sm"
        >
          Collection
        </Link>
        <Link
          href="/alerts"
          className="btn-ghost text-sm"
        >
          Alertes
        </Link>
        <LogoutButton />
      </div>
    </main>
  );
}
