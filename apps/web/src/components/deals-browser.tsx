'use client';

import { DealsList } from '@/components/deals-list';
import { MarketSearch, matchesMarketQuery } from '@/components/market-search';
import type { DealsPage } from '@/lib/deals';

export function DealsBrowser({ deals }: { deals: DealsPage }) {
  return (
    <MarketSearch label="Rechercher une carte ou un produit">
      {(query) => (
        <div className="mt-8">
          <section>
            <h2 className="text-2xl font-semibold tracking-tight">Cartes</h2>
            <DealsList
              deals={deals}
              items={deals.cards.falls.filter((item) => matchesMarketQuery(query, item))}
            />
          </section>
          <section className="mt-8">
            <h2 className="text-2xl font-semibold tracking-tight">Produits scellés</h2>
            <DealsList
              deals={deals}
              items={deals.sealed.falls.filter((item) => matchesMarketQuery(query, item))}
            />
          </section>
        </div>
      )}
    </MarketSearch>
  );
}
