'use client';

import { useMemo, useState } from 'react';

export type SearchOption = {
  value: string;
  label: string;
  keywords?: string;
};

function score(option: SearchOption, query: string): number {
  const haystack = `${option.label} ${option.value} ${option.keywords ?? ''}`.toLowerCase();
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return 1;
  }
  if (option.label.toLowerCase() === needle || option.value.toLowerCase() === needle) {
    return 4;
  }
  if (
    option.label.toLowerCase().startsWith(needle) ||
    option.value.toLowerCase().startsWith(needle)
  ) {
    return 3;
  }
  if (haystack.includes(needle)) {
    return 2;
  }
  return 0;
}

export function SearchSelect({
  label,
  value,
  onChange,
  options,
  placeholder = 'Rechercher…',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchOption[];
  placeholder?: string;
}) {
  const selected = options.find((option) => option.value === value);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const matches = useMemo(() => {
    return options
      .map((option) => ({ option, rank: score(option, query) }))
      .filter((item) => item.rank > 0)
      .sort(
        (left, right) =>
          right.rank - left.rank || left.option.label.localeCompare(right.option.label, 'fr'),
      )
      .slice(0, 8)
      .map((item) => item.option);
  }, [options, query]);

  return (
    <div className="relative">
      <label htmlFor={`search-${label}`} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={`search-${label}`}
        role="combobox"
        aria-expanded={open}
        aria-controls={`search-list-${label}`}
        value={open ? query : (selected?.label ?? '')}
        placeholder={selected ? selected.label : placeholder}
        onFocus={() => {
          setQuery('');
          setOpen(true);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 120);
        }}
        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
      />
      {open ? (
        <ul
          id={`search-list-${label}`}
          role="listbox"
          className="absolute z-10 mt-1 max-h-56 w-full overflow-auto rounded-md border border-slate-200 bg-white shadow"
        >
          <li>
            <button
              type="button"
              className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
            >
              Toutes
            </button>
          </li>
          {matches.map((option) => (
            <li key={option.value}>
              <button
                type="button"
                role="option"
                aria-selected={option.value === value}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(option.value);
                  setQuery('');
                  setOpen(false);
                }}
              >
                {option.label}
              </button>
            </li>
          ))}
          {matches.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-500">Aucun résultat proche</li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
