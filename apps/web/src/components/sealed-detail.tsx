'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { buildApiUrl } from '@/lib/api';
import { PriceChart } from './price-chart';
import { SealedFace } from './sealed-face';

type SealedItem = {
  id: string;
  name: string;
  category: string;
  market: string | null;
  currency: string | null;
  capturedOn: string | null;
  imageUrl: string | null;
  fallbackImageUrl: string | null;
  set: { name: string } | null;
};

export function SealedDetail({ id }: { id: string }) {
  const [item, setItem] = useState<SealedItem | null>(null);
  const [points, setPoints] = useState<Array<{ date: string; amount: string }> | null>(null);
  const [status, setStatus] = useState<'loading' | 'error' | 'missing' | 'ready'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch(buildApiUrl(`/sealed/${id}`), { signal: controller.signal, cache: 'no-store' }),
      fetch(buildApiUrl(`/sealed/${id}/history`), { signal: controller.signal, cache: 'no-store' }),
    ])
      .then(async ([detailResponse, historyResponse]) => {
        if (detailResponse.status === 404) {
          setStatus('missing');
          return;
        }
        if (!detailResponse.ok || !historyResponse.ok) {
          throw new Error('sealed detail failed');
        }
        setItem((await detailResponse.json()) as SealedItem);
        const history = (await historyResponse.json()) as {
          points: Array<{ date: string; amount: string }>;
        };
        setPoints(history.points);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setStatus('error');
      });
    return () => controller.abort();
  }, [id]);

  return (
    <div className="mt-6">
      <div className="flex flex-wrap gap-4">
        <Link href="/sealed" className="text-sm font-medium text-sky-800">
          Retour aux produits scellés
        </Link>
        <Link href="/cards" className="text-sm font-medium text-sky-800">
          Catalogue des cartes
        </Link>
      </div>
      {status === 'loading' ? (
        <p role="status" className="mt-6 text-slate-600">
          Chargement du produit
        </p>
      ) : null}
      {status === 'error' ? (
        <p role="alert" className="mt-6 text-rose-800">
          Le produit scellé est indisponible.
        </p>
      ) : null}
      {status === 'missing' ? (
        <p role="status" className="mt-6 text-slate-600">
          Ce produit est introuvable.
        </p>
      ) : null}
      {status === 'ready' && item ? (
        <section className="mt-6">
          <div className="flex items-start gap-5">
            <SealedFace
              name={item.name}
              category={item.category}
              imageUrl={item.imageUrl}
              fallbackImageUrl={item.fallbackImageUrl}
            />
            <div>
              <h1 className="text-4xl font-semibold tracking-tight">{item.name}</h1>
              <p className="mt-3 text-slate-600">
                {item.category}
                {item.set ? ` · ${item.set.name}` : ''}
              </p>
            </div>
          </div>
          <p className="mt-4 text-2xl font-semibold">
            {item.market ? `${item.market} €` : 'Prix indisponible'}
          </p>
          <p className="mt-8 text-sm font-medium tracking-wide text-slate-500 uppercase">
            Historique du prix
          </p>
          <PriceChart points={points ?? []} />
        </section>
      ) : null}
    </div>
  );
}
