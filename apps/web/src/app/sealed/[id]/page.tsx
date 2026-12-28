import { Suspense } from 'react';
import { SealedDetail } from '@/components/sealed-detail';

export const dynamic = 'force-dynamic';

export default async function SealedItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6 py-12">
      <p className="eyebrow">Produit scellé</p>
      <Suspense fallback={<p className="mt-6 text-zinc-400">Chargement du produit</p>}>
        <SealedDetail id={id} />
      </Suspense>
    </main>
  );
}
