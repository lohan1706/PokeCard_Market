'use client';

import Link from 'next/link';
import { useState } from 'react';
import { buildApiUrl } from '@/lib/api';
import { formatMarket, type CatalogCard } from '@/lib/catalog';

export function CardFace({ card, linked = true }: { card: CatalogCard; linked?: boolean }) {
  const primary = card.imageUrl?.startsWith('https://') ? card.imageUrl : null;
  const fallback = buildApiUrl(`/cards/${card.id}/image`);
  const [failed, setFailed] = useState<string[]>([]);
  const image = [primary, fallback].find((url) => url && !failed.includes(url)) ?? null;
  const body = (
    <>
      <div className="relative flex h-56 items-center justify-center bg-[#0b0b10] px-3 pt-4">
        {image ? (
          // TCGdex stays hotlinked. The API fallback covers a missing scan.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={`Illustration de ${card.name}`}
            className="h-full w-full object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.55)]"
            onError={() => setFailed((current) => [...current, image])}
          />
        ) : (
          <>
            <span className="absolute right-3 bottom-3 text-3xl font-semibold tracking-tight text-white/80">
              {card.hp ?? '—'}
            </span>
            <span className="absolute bottom-3 left-3 text-xs font-medium text-zinc-400">
              Scan indisponible
            </span>
          </>
        )}
        <span className="absolute top-3 left-3 rounded-full border border-white/10 bg-black/50 px-2 py-1 text-xs font-semibold text-white">
          {card.number}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        {linked ? (
          <h2 className="text-lg font-semibold tracking-tight text-white group-hover:text-[#d5ddff]">
            {card.name}
          </h2>
        ) : (
          <p className="text-lg font-semibold tracking-tight text-white">{card.name}</p>
        )}
        <p className="text-sm text-zinc-400">
          {card.rarity ?? 'Rareté inconnue'} · {card.set.name}
        </p>
        <p className="text-xs tracking-wide text-zinc-500 uppercase">{card.set.language}</p>
        <ul className="flex flex-wrap gap-1">
          {card.variants.map((variant) => (
            <li
              key={variant.code}
              className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-zinc-300"
            >
              {variant.name}
            </li>
          ))}
        </ul>
        <p className="mt-auto pt-3 text-xl font-semibold tracking-tight text-white">
          {formatMarket(card.market)}
        </p>
      </div>
    </>
  );
  const className =
    'group flex h-full flex-col overflow-hidden rounded-[1.4rem] border border-white/10 bg-[#101014] shadow-[0_24px_50px_-28px_rgba(0,0,0,0.9)] transition hover:-translate-y-0.5 hover:border-white/20';
  if (!linked) {
    return (
      <article className="flex flex-col overflow-hidden rounded-[1.4rem] border border-white/10 bg-[#101014] shadow-[0_24px_50px_-28px_rgba(0,0,0,0.9)] lg:sticky lg:top-24">
        {body}
      </article>
    );
  }
  return (
    <Link href={`/cards/${card.id}`} className={className}>
      {body}
    </Link>
  );
}
