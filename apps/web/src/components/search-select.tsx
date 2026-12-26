'use client';

import { useId, useMemo, useRef, useState } from 'react';

export type SearchOption = {
  value: string;
  label: string;
  keywords?: string;
};

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/(\d+)(?:st|nd|rd|th|e|er)/g, '$1')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function searchTokens(value: string): string[] {
  return normalizeSearchText(value)
    .split(' ')
    .filter(Boolean)
    .map((token) => (token.length > 4 && token.endsWith('s') ? token.slice(0, -1) : token));
}

export function scoreSearchOption(option: SearchOption, query: string): number {
  const haystack = `${option.label} ${option.value} ${option.keywords ?? ''}`;
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return 1;
  }
  if (
    option.label.toLowerCase() === needle ||
    option.value.toLowerCase() === needle ||
    normalizeSearchText(option.label) === normalizeSearchText(query)
  ) {
    return 4;
  }
  if (
    option.label.toLowerCase().startsWith(needle) ||
    option.value.toLowerCase().startsWith(needle)
  ) {
    return 3;
  }
  if (haystack.toLowerCase().includes(needle)) {
    return 2;
  }
  const haystackTokens = new Set(searchTokens(haystack));
  const queryTokens = searchTokens(query);
  if (queryTokens.length > 0 && queryTokens.every((token) => haystackTokens.has(token))) {
    return 2;
  }
  return 0;
}

export function rankSearchOptions(options: SearchOption[], query: string): SearchOption[] {
  return options
    .map((option) => ({
      option,
      rank: scoreSearchOption(option, query),
      extra: Math.max(0, searchTokens(option.label).length - searchTokens(query).length),
    }))
    .filter((item) => item.rank > 0)
    .sort(
      (left, right) =>
        right.rank - left.rank ||
        left.extra - right.extra ||
        left.option.label.localeCompare(right.option.label, 'fr'),
    )
    .map((item) => item.option);
}

export function bestSearchOption(options: SearchOption[], query: string): SearchOption | undefined {
  return rankSearchOptions(options, query)[0];
}

export function resolveSearchValue(
  options: SearchOption[],
  typed: string,
  current: string,
): string {
  const needle = typed.trim();
  if (!needle) {
    return '';
  }
  const selected = options.find((option) => option.value === current);
  if (selected && (selected.label === needle || selected.value === needle)) {
    return current;
  }
  return bestSearchOption(options, needle)?.value ?? current;
}

export function SearchSelect({
  label,
  name,
  value,
  onChange,
  options,
  placeholder = 'Rechercher…',
}: {
  label: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchOption[];
  placeholder?: string;
}) {
  const selected = options.find((option) => option.value === value);
  const selectedLabel = selected?.label ?? '';
  const listId = useId();
  const inputId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [seenValue, setSeenValue] = useState(value);
  const [open, setOpen] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  if (seenValue !== value) {
    setSeenValue(value);
    setDraft(null);
  }
  const text = draft ?? selectedLabel;
  const matches = useMemo(() => {
    if (!filtering) {
      return [...options].sort((left, right) => left.label.localeCompare(right.label, 'fr'));
    }
    return rankSearchOptions(options, text);
  }, [filtering, options, text]);

  function choose(next: string) {
    onChange(next);
    setDraft(null);
    setOpen(false);
  }

  function commitTyped() {
    const resolved = resolveSearchValue(options, text, value);
    if (resolved !== value) {
      choose(resolved);
      return;
    }
    setDraft(null);
    setOpen(false);
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <label htmlFor={inputId} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={inputId}
        name={name}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        value={text}
        placeholder={placeholder}
        onFocus={(event) => {
          setDraft(text);
          setFiltering(false);
          setOpen(true);
          event.currentTarget.select();
        }}
        onChange={(event) => {
          setDraft(event.target.value);
          setFiltering(true);
          setOpen(true);
          setActiveIndex(0);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            setActiveIndex((index) => Math.min(index + 1, Math.max(matches.length - 1, 0)));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActiveIndex((index) => Math.max(index - 1, 0));
          } else if (event.key === 'Enter') {
            if (open && matches[activeIndex]) {
              event.preventDefault();
              choose(matches[activeIndex].value);
            } else if (text.trim()) {
              event.preventDefault();
              commitTyped();
            }
          } else if (event.key === 'Escape') {
            setDraft(null);
            setOpen(false);
          }
        }}
        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
      />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-80 w-full overflow-auto rounded-md border border-slate-200 bg-white shadow"
        >
          <li>
            <button
              type="button"
              className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose('')}
            >
              Toutes
            </button>
          </li>
          {matches.map((option, index) => (
            <li key={option.value}>
              <button
                type="button"
                role="option"
                aria-selected={option.value === value}
                className={`block w-full px-3 py-2 text-left text-sm hover:bg-slate-50 ${
                  index === activeIndex ? 'bg-slate-50' : ''
                }`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option.value)}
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
