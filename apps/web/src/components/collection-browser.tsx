'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { buildApiUrl } from '@/lib/api';
import { EbayLinks } from './ebay-links';
import { PriceChart } from './price-chart';

function CollectionThumb({ item }: { item: CollectionItem }) {
  const cardId = item.kind === 'card' ? item.href.split('/').pop() : null;
  const fallback = cardId ? buildApiUrl(`/cards/${cardId}/image`) : null;
  const [failed, setFailed] = useState<string[]>([]);
  const image = [item.imageUrl, fallback].find((url) => url && !failed.includes(url)) ?? null;
  if (!image) {
    return null;
  }
  return (
    // Catalog images stay on their hosts; a missing scan falls back to our API.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image}
      alt=""
      className="h-16 w-16 rounded-lg bg-white/5 object-contain"
      onError={() => setFailed((current) => [...current, image])}
    />
  );
}

type CollectionItem = {
  id: string;
  kind: 'card' | 'sealed';
  name: string;
  detail: string;
  language: string | null;
  condition: string | null;
  setName: string | null;
  href: string;
  sourceUrl: string | null;
  imageUrl: string | null;
  quantity: number;
  referencePrice: string | null;
  unitPrice: string | null;
  verifiedPrice: string | null;
  verifiedOn: string | null;
  priceKind: 'verified' | 'reference';
  lineValue: string | null;
  changePercent: string | null;
};

type CollectionView = {
  value: string;
  previousValue: string | null;
  changeAmount: string | null;
  changePercent: string | null;
  valuedOn: string | null;
  items: CollectionItem[];
  history: Array<{ date: string; amount: string }>;
};

function ChangeMark({ percent }: { percent: string | null }) {
  if (percent === null) {
    return null;
  }
  const value = Number(percent);
  if (value > 0) {
    return <span className="font-medium text-emerald-300">↑ {percent} %</span>;
  }
  if (value < 0) {
    return <span className="font-medium text-rose-700">↓ {percent.replace('-', '')} %</span>;
  }
  return <span className="font-medium text-zinc-400">0,00 %</span>;
}

export function CollectionBrowser() {
  const [data, setData] = useState<CollectionView | null>(null);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');

  function load() {
    return fetch(buildApiUrl('/collection'), { cache: 'no-store' }).then(async (response) => {
      if (!response.ok) {
        throw new Error('collection failed');
      }
      setData((await response.json()) as CollectionView);
      setStatus('ready');
    });
  }

  useEffect(() => {
    void load().catch(() => setStatus('error'));
  }, []);

  if (status === 'loading') {
    return (
      <p role="status" className="mt-8 text-zinc-400">
        Chargement de la collection
      </p>
    );
  }
  if (status === 'error' || !data) {
    return (
      <p role="alert" className="mt-8 text-rose-300">
        La collection est indisponible.
      </p>
    );
  }

  return (
    <div className="mt-8">
      <div className="panel p-6">
        <p className="eyebrow">Valeur</p>
        <p className="gradient-text mt-3 text-5xl font-semibold tracking-tight">{data.value} €</p>
        <p className="mt-2 text-lg">
          {data.changePercent ? (
            <>
              <ChangeMark percent={data.changePercent} />
              {data.changeAmount ? (
                <span className="ml-2 text-zinc-400">
                  {Number(data.changeAmount) > 0 ? '+' : ''}
                  {data.changeAmount} €
                </span>
              ) : null}
            </>
          ) : (
            <span className="text-base text-zinc-400">
              La variation apparaîtra après la prochaine mise à jour des prix.
            </span>
          )}
        </p>
        {data.valuedOn ? (
          <p className="mt-1 text-sm text-zinc-500">Prix du {data.valuedOn}</p>
        ) : null}
      </div>

      <p className="mt-8 text-sm font-medium tracking-wide text-zinc-500 uppercase">
        Évolution du prix de référence
      </p>
      <PriceChart points={data.history} />

      {data.items.length === 0 ? (
        <p className="mt-8 text-zinc-400">
          Votre collection est vide.{' '}
          <Link href="/cards" className="link">
            Ajoutez une carte
          </Link>{' '}
          ou{' '}
          <Link href="/sealed" className="link">
            un produit scellé
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-6 panel divide-y divide-white/10 overflow-hidden">
          {data.items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 px-4 py-3"
            >
              <div className="flex items-center gap-4">
                <CollectionThumb item={item} />
                <div>
                  <Link href={item.href} className="link">
                    {item.name}
                  </Link>
                  <p className="text-sm text-zinc-500">{item.detail}</p>
                  {item.sourceUrl ? (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm link"
                    >
                      Voir les offres sur Cardmarket
                    </a>
                  ) : null}
                  <EbayLinks
                    query={
                      item.kind === 'card' && item.setName
                        ? `${item.name} ${item.setName}`
                        : item.name
                    }
                    language={item.language}
                    condition={item.condition}
                    sealed={item.kind === 'sealed'}
                  />
                  <p className="mt-1 text-xs text-zinc-500">
                    Prix de référence
                    {item.referencePrice ? ` · ${item.referencePrice} €` : ' indisponible'}
                    {' · '}
                    toutes langues, tous états
                  </p>
                  <form
                    className="mt-2 flex flex-wrap items-end gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const form = event.currentTarget;
                      const raw = new FormData(form).get('verifiedPrice');
                      const value = typeof raw === 'string' ? raw.trim().replace(',', '.') : '';
                      const verifiedPrice = value === '' ? null : Number(value);
                      if (
                        verifiedPrice !== null &&
                        (!Number.isFinite(verifiedPrice) || verifiedPrice < 0.01)
                      ) {
                        return;
                      }
                      void fetch(buildApiUrl(`/collection/items/${item.id}`), {
                        method: 'PATCH',
                        headers: { 'content-type': 'application/json' },
                        body: JSON.stringify({ verifiedPrice }),
                      }).then(() => load());
                    }}
                  >
                    <label className="text-sm text-zinc-400">
                      Prix vérifié
                      <input
                        name="verifiedPrice"
                        type="text"
                        inputMode="decimal"
                        defaultValue={item.verifiedPrice ?? ''}
                        placeholder="ex. 18.50"
                        className="field ml-2 w-24"
                      />
                    </label>
                    <button type="submit" className="text-sm link">
                      Enregistrer
                    </button>
                  </form>
                  {item.verifiedOn ? (
                    <p className="mt-1 text-xs text-zinc-500">Vérifié le {item.verifiedOn}</p>
                  ) : (
                    <p className="mt-1 text-xs text-zinc-500">
                      Ouvrez Cardmarket, filtrez la langue et l’état, puis notez le prix vu.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <label className="text-sm text-zinc-400">
                  Qté
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    defaultValue={item.quantity}
                    className="field ml-2 w-16"
                    onBlur={(event) => {
                      const quantity = Number(event.target.value);
                      if (
                        !Number.isInteger(quantity) ||
                        quantity < 1 ||
                        quantity === item.quantity
                      ) {
                        return;
                      }
                      void fetch(buildApiUrl(`/collection/items/${item.id}`), {
                        method: 'PATCH',
                        headers: { 'content-type': 'application/json' },
                        body: JSON.stringify({ quantity }),
                      }).then(() => load());
                    }}
                  />
                </label>
                <p className="text-right font-medium">
                  {item.lineValue ? `${item.lineValue} €` : 'Prix indisponible'}
                  <span className="mt-1 block text-xs font-normal text-zinc-500">
                    {item.priceKind === 'verified' ? 'Prix vérifié' : 'Prix de référence'}
                  </span>
                  <span className="mt-1 block text-xs font-normal">
                    <ChangeMark percent={item.changePercent} />
                  </span>
                </p>
                <button
                  type="button"
                  className="text-sm font-medium text-rose-300"
                  onClick={() => {
                    void fetch(buildApiUrl(`/collection/items/${item.id}`), {
                      method: 'DELETE',
                    }).then(() => load());
                  }}
                >
                  Retirer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
