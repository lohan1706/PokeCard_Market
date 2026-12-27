import { redirect } from 'next/navigation';
import { CollectionBrowser } from '@/components/collection-browser';
import { getCurrentUser } from '@/lib/current-user';

export const dynamic = 'force-dynamic';

export default async function CollectionPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login?next=/collection');
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-12">
      <p className="text-sm font-medium tracking-wide text-sky-700 uppercase">Compte</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">Collection</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Cartes et produits scellés que vous possédez. Sans prix vérifié, la valeur suit le prix de
        référence Cardmarket, toutes langues et tous états. Un prix vérifié remplace ce repère pour
        l’exemplaire concerné.
      </p>
      <CollectionBrowser />
    </main>
  );
}
