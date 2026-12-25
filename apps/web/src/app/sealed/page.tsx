import Link from 'next/link';
import { SealedBrowser } from '@/components/sealed-browser';

export const dynamic = 'force-dynamic';

export default function SealedPage() {
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-12">
      <p className="text-sm font-medium tracking-wide text-sky-700 uppercase">Catalogue</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">Produits scellés</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Boosters, displays, coffrets et autres produits scellés. Le prix de référence vient du guide
        Cardmarket du jour, en euros.{' '}
        <Link href="/cards" className="font-medium text-sky-800 hover:underline">
          Retour au catalogue des cartes
        </Link>
      </p>
      <SealedBrowser />
    </main>
  );
}
