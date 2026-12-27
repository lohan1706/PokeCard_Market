'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { buildApiUrl } from '@/lib/api';
import { LANGUAGE_LABELS } from '@/lib/languages';
import { AlertCreate } from './alert-create';
import { EbayLinks } from './ebay-links';
import { CollectionAddSealed } from './collection-add';
import { PriceChart } from './price-chart';
import { SealedFace } from './sealed-face';

type SealedLanguage = {
  language: string;
  id: string;
  market: string | null;
};

type SealedItem = {
  id: string;
  name: string;
  category: string;
  market: string | null;
  currency: string | null;
  capturedOn: string | null;
  imageUrl: string | null;
  language: string;
  languages: SealedLanguage[];
  set: { name: string } | null;
  sourceUrl: string | null;
};

export function SealedDetail({ id }: { id: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const language = searchParams.get('language') ?? '';
  const [item, setItem] = useState<SealedItem | null>(null);
  const [points, setPoints] = useState<Array<{ date: string; amount: string }> | null>(null);
  const [status, setStatus] = useState<'loading' | 'error' | 'missing' | 'ready'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    const query = language ? `?language=${encodeURIComponent(language)}` : '';
    fetch(buildApiUrl(`/sealed/${id}${query}`), { signal: controller.signal, cache: 'no-store' })
      .then(async (detailResponse) => {
        if (detailResponse.status === 404) {
          setStatus('missing');
          return;
        }
        if (!detailResponse.ok) {
          throw new Error('sealed detail failed');
        }
        const detail = (await detailResponse.json()) as SealedItem;
        if (detail.id !== id) {
          router.replace(`/sealed/${detail.id}?language=${encodeURIComponent(detail.language)}`);
          return;
        }
        const historyResponse = await fetch(buildApiUrl(`/sealed/${detail.id}/history`), {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!historyResponse.ok) {
          throw new Error('sealed history failed');
        }
        setItem(detail);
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
  }, [id, language, router]);

  const westernShared =
    item?.languages.filter((entry) => ['fr', 'en', 'it'].includes(entry.language)) ?? [];
  const sameWesternPrice =
    westernShared.length > 1 && westernShared.every((entry) => entry.id === westernShared[0]?.id);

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
            <SealedFace name={item.name} category={item.category} imageUrl={item.imageUrl} large />
            <div>
              <h1 className="text-4xl font-semibold tracking-tight">{item.name}</h1>
              <p className="mt-3 text-slate-600">
                {item.category}
                {item.set ? ` · ${item.set.name}` : ''}
              </p>
              {item.languages.length > 0 ? (
                <label
                  className="mt-4 block text-sm text-slate-700"
                  htmlFor="sealed-detail-language"
                >
                  Langue
                  <select
                    id="sealed-detail-language"
                    value={item.language}
                    onChange={(event) => {
                      const next = item.languages.find(
                        (entry) => entry.language === event.target.value,
                      );
                      if (!next) {
                        return;
                      }
                      router.push(
                        `/sealed/${next.id}?language=${encodeURIComponent(next.language)}`,
                      );
                    }}
                    className="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-2"
                  >
                    {item.languages.map((entry) => (
                      <option key={entry.language} value={entry.language}>
                        {LANGUAGE_LABELS[entry.language] ?? entry.language}
                        {entry.market ? ` · ${entry.market} €` : ''}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          </div>
          <p className="mt-4 text-2xl font-semibold">
            {item.market ? `${item.market} €` : 'Prix indisponible'}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Prix de référence Cardmarket, toutes langues et tous états
          </p>
          {item.sourceUrl ? (
            <p className="mt-2 text-sm">
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-sky-800 hover:underline"
              >
                Voir les offres sur Cardmarket
              </a>
            </p>
          ) : null}
          <EbayLinks query={item.name} language={item.language} sealed />
          <CollectionAddSealed sealedProductId={item.id} />
          <AlertCreate sealedProductId={item.id} />
          {sameWesternPrice && ['fr', 'en', 'it'].includes(item.language) ? (
            <p className="mt-2 text-sm text-slate-600">
              Le guide Cardmarket donne un seul prix pour les versions française, anglaise et
              italienne de ce produit.
            </p>
          ) : null}
          <p className="mt-8 text-sm font-medium tracking-wide text-slate-500 uppercase">
            Historique du prix
          </p>
          <PriceChart points={points ?? []} />
        </section>
      ) : null}
    </div>
  );
}
