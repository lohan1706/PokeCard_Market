'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { buildApiUrl } from '@/lib/api';
import { formatMarket, isCatalogCard, type CatalogCard } from '@/lib/catalog';
import { LANGUAGE_LABELS } from '@/lib/languages';
import { CardFace } from './card-face';
import { EbayLinks } from './ebay-links';
import { AlertCreate } from './alert-create';
import { CollectionAddCard } from './collection-add';
import { PriceChart } from './price-chart';

export function CardDetail({ id }: { id: string }) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<{
    id: string;
    status: 'loading' | 'error' | 'missing' | 'ready';
    card: CatalogCard | null;
  }>({ id, status: 'loading', card: null });
  const [history, setHistory] = useState<{
    id: string;
    variant: string;
    points: Array<{ date: string; amount: string }>;
  } | null>(null);
  const [ebayCondition, setEbayCondition] = useState('NM');

  if (snapshot.id !== id) {
    setSnapshot({ id, status: 'loading', card: null });
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch(buildApiUrl(`/cards/${id}`), { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        if (response.status === 404) {
          setSnapshot({ id, status: 'missing', card: null });
          return;
        }
        if (!response.ok) {
          throw new Error('card request failed');
        }
        const body: unknown = await response.json();
        if (!isCatalogCard(body)) {
          throw new Error('card payload invalid');
        }
        setSnapshot({ id, status: 'ready', card: body });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setSnapshot({ id, status: 'error', card: null });
      });
    return () => controller.abort();
  }, [id]);

  const historyVariant =
    snapshot.card?.variants.find((variant) => variant.market)?.code ??
    snapshot.card?.variants[0]?.code ??
    '';

  useEffect(() => {
    if (snapshot.status !== 'ready' || !historyVariant) {
      return;
    }
    const controller = new AbortController();
    fetch(buildApiUrl(`/cards/${id}/history?variant=${encodeURIComponent(historyVariant)}`), {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error('history request failed');
        }
        const body = (await response.json()) as {
          variants: Array<{ code: string; points: Array<{ date: string; amount: string }> }>;
        };
        const series = body.variants.find((variant) => variant.code === historyVariant);
        setHistory({ id, variant: historyVariant, points: series?.points ?? [] });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setHistory({ id, variant: historyVariant, points: [] });
      });
    return () => controller.abort();
  }, [id, historyVariant, snapshot.status]);

  return (
    <div className="mt-8">
      <Link href="/cards" className="text-sm font-medium text-sky-800">
        Retour au catalogue
      </Link>
      {snapshot.status === 'loading' ? (
        <p role="status" className="mt-8 text-slate-600">
          Chargement de la carte
        </p>
      ) : null}
      {snapshot.status === 'error' ? (
        <p role="alert" className="mt-8 text-rose-800">
          Le détail de la carte est indisponible.
        </p>
      ) : null}
      {snapshot.status === 'missing' ? (
        <p role="status" className="mt-8 text-slate-600">
          Cette carte est introuvable.
        </p>
      ) : null}
      {snapshot.status === 'ready' && snapshot.card ? (
        <div className="mt-6 grid gap-8 lg:grid-cols-[18rem_1fr]">
          <CardFace card={snapshot.card} linked={false} />
          <section>
            <h1 className="text-4xl font-semibold tracking-tight">{snapshot.card.name}</h1>
            <p className="mt-3 text-lg text-slate-600">
              {snapshot.card.set.name} · n° {snapshot.card.number} ·{' '}
              {snapshot.card.rarity ?? 'Rareté inconnue'}
            </p>
            <p className="mt-2 text-slate-600">
              {snapshot.card.supertype ?? 'Carte'}
              {snapshot.card.subtypes.length > 0 ? ` · ${snapshot.card.subtypes.join(', ')}` : ''}
            </p>
            {(snapshot.card.languages?.length ?? 0) > 0 ? (
              <label className="mt-4 block text-sm text-slate-700" htmlFor="card-detail-language">
                Langue
                <select
                  id="card-detail-language"
                  value={snapshot.card.set.language}
                  onChange={(event) => {
                    const next = snapshot.card?.languages?.find(
                      (entry) => entry.language === event.target.value,
                    );
                    if (next) {
                      router.push(`/cards/${next.id}`);
                    }
                  }}
                  className="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-2"
                >
                  {snapshot.card.languages?.map((entry) => (
                    <option key={entry.id} value={entry.language}>
                      {LANGUAGE_LABELS[entry.language] ?? entry.language}
                      {entry.market
                        ? ` · ${entry.market.amount} ${entry.market.currency === 'EUR' ? '€' : entry.market.currency}`
                        : ''}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {(snapshot.card.languages?.length ?? 0) > 1 ? (
              <p className="mt-2 text-sm text-slate-600">
                Le guide Cardmarket donne un prix par produit, pas par langue. Le français,
                l’anglais et l’italien partagent souvent le même produit, donc le même prix. Le
                japonais et le chinois ont parfois un autre produit, donc un autre prix.
              </p>
            ) : null}
            {(snapshot.card.languages?.length ?? 0) > 0 ? null : (
              <p className="mt-2 text-slate-600">langue {snapshot.card.set.language}</p>
            )}
            <label className="mt-4 block text-sm text-slate-700" htmlFor="card-ebay-condition">
              État pour la recherche eBay
              <select
                id="card-ebay-condition"
                value={ebayCondition}
                onChange={(event) => setEbayCondition(event.target.value)}
                className="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                <option value="NM">Near Mint</option>
                <option value="EX">Excellent</option>
                <option value="LP">Light Played</option>
                <option value="GD">Good</option>
                <option value="PL">Played</option>
                <option value="PO">Poor</option>
                <option value="MT">Mint</option>
              </select>
            </label>
            <EbayLinks
              query={`${snapshot.card.name} ${snapshot.card.set.name}`}
              language={snapshot.card.set.language}
              condition={ebayCondition}
            />
            <p className="mt-6 text-sm font-medium tracking-wide text-slate-500 uppercase">
              Variantes
            </p>
            {snapshot.card.variants.length === 0 ? (
              <p className="mt-3 text-slate-600">Variante indisponible</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
                {snapshot.card.variants.map((variant) => (
                  <li key={variant.code} className="px-4 py-3">
                    <div className="flex items-center justify-between">
                      <span>{variant.name}</span>
                      <span className="text-right font-medium">
                        {variant.market && variant.currency
                          ? formatMarket({ amount: variant.market, currency: variant.currency })
                          : 'Prix indisponible'}
                        {variant.capturedOn ? (
                          <span className="mt-1 block text-xs font-normal text-slate-500">
                            Prix de référence Cardmarket, toutes langues et tous états ·{' '}
                            {variant.capturedOn}
                            {variant.source ? ` · ${variant.source}` : ''}
                            {variant.sourceUrl ? (
                              <>
                                {' · '}
                                <a
                                  href={variant.sourceUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-medium text-sky-800 hover:underline"
                                >
                                  Voir les offres sur Cardmarket
                                </a>
                              </>
                            ) : null}
                          </span>
                        ) : null}
                      </span>
                    </div>
                    {variant.conditions?.length ? (
                      <>
                        <p className="mt-3 text-sm text-slate-600">
                          Estimation par état, calculée à partir du prix de référence. Ce n’est pas
                          un prix Cardmarket.
                        </p>
                        <ul className="mt-2 grid gap-1 text-sm text-slate-600 sm:grid-cols-2">
                          {variant.conditions.map((condition) => (
                            <li key={condition.code} className="flex justify-between gap-3">
                              <span>
                                {condition.code} · {condition.label}
                              </span>
                              <span>
                                {variant.currency
                                  ? formatMarket({
                                      amount: condition.amount,
                                      currency: variant.currency,
                                    })
                                  : condition.amount}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : null}
                    <CollectionAddCard
                      cardId={id}
                      variant={variant.code}
                      conditions={
                        variant.conditions?.length
                          ? variant.conditions
                          : [{ code: 'NM', label: 'Near Mint' }]
                      }
                    />
                    <AlertCreate cardId={id} variant={variant.code} />
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-8 text-sm font-medium tracking-wide text-slate-500 uppercase">
              Historique du prix
            </p>
            <p className="mt-2 text-sm text-slate-600">
              Courbe du prix de référence Cardmarket, tous états confondus
              {historyVariant ? ` · ${historyVariant}` : ''}.
            </p>
            {history?.id === id ? (
              <PriceChart points={history.points} />
            ) : (
              <p role="status" className="mt-3 text-slate-600">
                Chargement de l’historique
              </p>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
