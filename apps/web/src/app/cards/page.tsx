import { CatalogBrowser } from '@/components/catalog-browser';
import { catalogQueryFromParams } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export default async function CardsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = catalogQueryFromParams(await searchParams);
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-12">
      <p className="text-sm font-medium tracking-wide text-sky-700 uppercase">Catalogue</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">Cartes</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Extensions internationales en français et extensions japonaises. Le prix affiché est le prix
        de référence Cardmarket du jour, en euros. Les images restent hébergées par TCGdex.
      </p>
      <CatalogBrowser query={query} />
    </main>
  );
}
