'use client';

import { useMemo, useState, type ReactNode } from 'react';

export function MarketSearch({
  label,
  children,
}: {
  label: string;
  children: (query: string) => ReactNode;
}) {
  const [query, setQuery] = useState('');
  const content = useMemo(() => children(query.trim().toLowerCase()), [children, query]);
  return (
    <div>
      <label className="mt-6 block text-sm font-medium text-slate-700">
        {label}
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Absol, booster…"
          className="mt-1 block w-full max-w-md rounded-md border border-slate-300 px-3 py-2 font-normal"
        />
      </label>
      {content}
    </div>
  );
}

export function matchesMarketQuery(query: string, row: { name: string; detail: string }): boolean {
  if (!query) {
    return true;
  }
  return `${row.name} ${row.detail}`.toLowerCase().includes(query);
}
