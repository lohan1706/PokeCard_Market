import { ebayConditionLabel, ebaySearchUrl } from '@/lib/ebay-search';

export function EbayLinks({
  query,
  language,
  condition,
  sealed = false,
}: {
  query: string;
  language?: string | null;
  condition?: string | null;
  sealed?: boolean;
}) {
  const auction = ebaySearchUrl({ query, language, condition, sealed });
  const sold = ebaySearchUrl({ query, language, condition, sealed, sold: true });
  const detail = sealed ? 'produit neuf' : ebayConditionLabel(condition);
  return (
    <p className="mt-2 text-sm text-slate-600">
      <a
        href={auction}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-sky-800 hover:underline"
      >
        Voir les enchères eBay
      </a>
      {' · '}
      <a
        href={sold}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-sky-800 hover:underline"
      >
        Voir les ventes eBay terminées
      </a>
      <span className="mt-1 block text-xs text-slate-500">
        Recherche eBay, {detail}. L’application n’importe pas ces prix.
      </span>
    </p>
  );
}
