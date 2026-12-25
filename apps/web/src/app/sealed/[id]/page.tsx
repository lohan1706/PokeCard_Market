import { Suspense } from 'react';
import { SealedDetail } from '@/components/sealed-detail';

export const dynamic = 'force-dynamic';

export default async function SealedItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6 py-12">
      <p className="text-sm font-medium tracking-wide text-sky-700 uppercase">Produit scellé</p>
      <Suspense fallback={<p className="mt-6 text-slate-600">Chargement du produit</p>}>
        <SealedDetail id={id} />
      </Suspense>
    </main>
  );
}
