'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { buildApiUrl } from '@/lib/api';
import { LANGUAGE_LABELS } from '@/lib/languages';
import { setSearchKeywords } from '@/lib/set-key';
import { resolveSearchValue, SearchSelect, type SearchOption } from './search-select';
import { SealedFace } from './sealed-face';

const CATEGORY_LABELS: Record<string, string> = {
  'Pokémon Blisters': 'Blisters',
  'Pokémon Elite Trainer Boxes': 'ETB',
  'Pokémon Box Set': 'Coffrets',
  'Pokémon Booster': 'Boosters',
  'Pokémon Display': 'Displays',
  'Pokémon Tins': 'Pokébox',
  'Pokémon Theme Decks': 'Decks',
  'Pokémon Trainer Kits': 'Kits dresseur',
  'PCG Set': 'Sets PCG',
};

function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

type SealedItem = {
  id: string;
  name: string;
  category: string;
  market: string | null;
  currency: string | null;
  priceBasis: string | null;
  capturedOn: string | null;
  imageUrl: string | null;
  set: { code: string; name: string } | null;
};

type SealedPage = {
  items: SealedItem[];
  page: number;
  pageCount: number;
  total: number;
};

type SealedFilters = {
  categories: string[];
  sets: Array<{
    code: string;
    name: string;
    languages: string[];
    names: string[];
    labels?: Record<string, string>;
    categoriesByLanguage?: Record<string, string[]>;
  }>;
  languages: string[];
};

function basisLabel(basis: string | null): string {
  if (basis === 'TREND') return 'trend';
  if (basis === 'AVG') return 'moyenne';
  if (basis === 'LOW') return 'prix bas';
  return '';
}

function setCategories(set: SealedFilters['sets'][number], language: string): string[] {
  const byLanguage = set.categoriesByLanguage ?? {};
  if (language) {
    return byLanguage[language] ?? [];
  }
  return [...new Set(Object.values(byLanguage).flat())];
}

function setOptions(
  filters: SealedFilters | null,
  language: string,
  category: string,
): SearchOption[] {
  return (filters?.sets ?? [])
    .filter((set) => !language || set.languages.includes(language))
    .filter((set) => !category || setCategories(set, language).includes(category))
    .map((set) => ({
      value: set.code,
      label: (language && set.labels?.[language]) || set.name,
      keywords: setSearchKeywords(set),
    }));
}

function categoryOptions(
  filters: SealedFilters | null,
  language: string,
  setCode: string,
): string[] {
  const categories = filters?.categories ?? [];
  if (!setCode) {
    if (!language) {
      return categories;
    }
    const available = new Set((filters?.sets ?? []).flatMap((set) => setCategories(set, language)));
    return categories.filter((category) => available.has(category));
  }
  const selected = filters?.sets.find((set) => set.code === setCode);
  if (!selected) {
    return [];
  }
  const available = new Set(setCategories(selected, language));
  return categories.filter((category) => available.has(category));
}

export function SealedBrowser() {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [set, setSet] = useState('');
  const [language, setLanguage] = useState('');
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const requestKey = `${name}|${category}|${set}|${language}|${direction}|${page}`;
  const [snapshot, setSnapshot] = useState<{
    key: string;
    status: 'loading' | 'error' | 'ready';
    data: SealedPage | null;
    filters: SealedFilters | null;
  }>({ key: requestKey, status: 'loading', data: null, filters: null });

  if (snapshot.key !== requestKey) {
    setSnapshot({
      key: requestKey,
      status: 'loading',
      data: snapshot.data,
      filters: snapshot.filters,
    });
  }

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (name) params.set('name', name);
    if (category) params.set('category', category);
    if (set) params.set('set', set);
    if (language) params.set('language', language);
    params.set('direction', direction);
    params.set('page', String(page));
    Promise.all([
      fetch(buildApiUrl(`/sealed?${params.toString()}`), {
        signal: controller.signal,
        cache: 'no-store',
      }),
      fetch(buildApiUrl('/sealed/filters'), { signal: controller.signal, cache: 'no-store' }),
    ])
      .then(async ([listResponse, filtersResponse]) => {
        if (!listResponse.ok || !filtersResponse.ok) {
          throw new Error('sealed request failed');
        }
        setSnapshot({
          key: requestKey,
          status: 'ready',
          data: (await listResponse.json()) as SealedPage,
          filters: (await filtersResponse.json()) as SealedFilters,
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setSnapshot({ key: requestKey, status: 'error', data: null, filters: null });
      });
    return () => controller.abort();
  }, [name, category, set, language, direction, page, requestKey]);

  const status = snapshot.status;
  const data = snapshot.data;
  const filters = snapshot.filters;
  const extensions = setOptions(filters, language, category);
  const categories = categoryOptions(filters, language, set);
  const languages = filters?.languages?.length
    ? filters.languages
    : (['fr', 'en', 'it', 'ja', 'zh'] as string[]);

  return (
    <div className="mt-8">
      <form
        className="grid gap-3 md:grid-cols-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const nextLanguage = String(form.get('language') ?? '');
          const nextSets = setOptions(filters, nextLanguage, category);
          const nextSet = resolveSearchValue(nextSets, String(form.get('set') ?? ''), set);
          const nextCategories = categoryOptions(filters, nextLanguage, nextSet);
          setName(String(form.get('name') ?? '').trim());
          setLanguage(nextLanguage);
          setSet(nextSet);
          if (category && !nextCategories.includes(category)) {
            setCategory('');
          }
          setPage(1);
        }}
      >
        <label className="text-sm text-slate-700">
          Nom
          <input
            name="name"
            defaultValue={name}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
            placeholder="ETB, booster…"
          />
        </label>
        <label className="text-sm text-slate-700">
          Catégorie
          <select
            value={category}
            onChange={(event) => {
              const nextCategory = event.target.value;
              const allowed = setOptions(filters, language, nextCategory);
              setCategory(nextCategory);
              if (set && !allowed.some((option) => option.value === set)) {
                setSet('');
              }
              setPage(1);
            }}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          >
            <option value="">Toutes</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {categoryLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <SearchSelect
          label="Extension"
          name="set"
          value={set}
          onChange={(next) => {
            setSet(next);
            const nextCategories = categoryOptions(filters, language, next);
            if (category && !nextCategories.includes(category)) {
              setCategory('');
            }
            setPage(1);
          }}
          placeholder="151, Set de Base…"
          options={extensions}
        />
        <label className="text-sm text-slate-700" htmlFor="sealed-language">
          Langue
          <select
            id="sealed-language"
            name="language"
            value={language}
            onChange={(event) => {
              const nextLanguage = event.target.value;
              const allowed = setOptions(filters, nextLanguage, category);
              const nextSet = set && allowed.some((option) => option.value === set) ? set : '';
              const nextCategories = categoryOptions(filters, nextLanguage, nextSet);
              setLanguage(nextLanguage);
              setSet(nextSet);
              if (category && !nextCategories.includes(category)) {
                setCategory('');
              }
              setPage(1);
            }}
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
          >
            <option value="">Toutes</option>
            {languages.map((item) => (
              <option key={item} value={item}>
                {LANGUAGE_LABELS[item] ?? item}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-slate-700" htmlFor="sealed-direction">
          Prix
          <select
            id="sealed-direction"
            value={direction}
            onChange={(event) => {
              setDirection(event.target.value === 'desc' ? 'desc' : 'asc');
              setPage(1);
            }}
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
          >
            <option value="asc">Croissant</option>
            <option value="desc">Décroissant</option>
          </select>
        </label>
        <button type="submit" className="self-end rounded-md bg-sky-700 px-4 py-2 text-white">
          Rechercher
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setCategory('');
            setPage(1);
          }}
          className={`rounded-full px-3 py-1 text-sm ${category === '' ? 'bg-sky-700 text-white' : 'bg-slate-100 text-slate-700'}`}
        >
          Tous
        </button>
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              const allowed = setOptions(filters, language, item);
              setCategory(item);
              if (set && !allowed.some((option) => option.value === set)) {
                setSet('');
              }
              setPage(1);
            }}
            className={`rounded-full px-3 py-1 text-sm ${category === item ? 'bg-sky-700 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            {categoryLabel(item)}
          </button>
        ))}
      </div>

      {status === 'loading' ? (
        <p role="status" className="mt-8 text-slate-600">
          Chargement des produits scellés
        </p>
      ) : null}
      {status === 'error' ? (
        <p role="alert" className="mt-8 text-rose-800">
          Les produits scellés sont indisponibles.
        </p>
      ) : null}
      {status === 'ready' && data ? (
        <>
          <p className="mt-6 text-sm text-slate-600">{data.total} produits</p>
          <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200">
            {data.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="flex items-center gap-4">
                  <SealedFace
                    name={item.name}
                    category={categoryLabel(item.category)}
                    imageUrl={item.imageUrl}
                  />
                  <div>
                    <Link
                      href={
                        language
                          ? `/sealed/${item.id}?language=${encodeURIComponent(language)}`
                          : `/sealed/${item.id}`
                      }
                      className="font-medium text-sky-800 hover:underline"
                    >
                      {item.name}
                    </Link>
                    <p className="text-sm text-slate-500">
                      {categoryLabel(item.category)}
                      {item.set ? ` · ${item.set.name}` : ''}
                    </p>
                  </div>
                </div>
                <p className="text-right font-medium">
                  {item.market ? `${item.market} €` : 'Prix indisponible'}
                  {item.capturedOn ? (
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      {basisLabel(item.priceBasis)} · {item.capturedOn}
                    </span>
                  ) : null}
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-md border border-slate-300 px-3 py-2 disabled:opacity-40"
            >
              Précédent
            </button>
            <button
              type="button"
              disabled={!data || page >= data.pageCount}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-md border border-slate-300 px-3 py-2 disabled:opacity-40"
            >
              Suivant
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
