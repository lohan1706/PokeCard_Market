import Link from 'next/link';
import { SealedBrowser } from '@/components/sealed-browser';

export const dynamic = 'force-dynamic';

export default function SealedPage() {
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-12">
      <p className="eyebrow">Catalogue</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">Produits scellés</h1>
      <p className="mt-3 max-w-2xl text-zinc-400">
        Boosters, displays, coffrets et autres produits scellés. Le prix de référence vient du guide
        Cardmarket du jour, en euros.{' '}
        <Link href="/cards" className="link">
          Retour au catalogue des cartes
        </Link>
      </p>
      <SealedBrowser />
    </main>
  );
}
