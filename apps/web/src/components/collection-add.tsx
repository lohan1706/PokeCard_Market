'use client';

import Link from 'next/link';
import { useState } from 'react';
import { buildApiUrl } from '@/lib/api';

export function CollectionAddCard({
  cardId,
  variant,
  conditions,
}: {
  cardId: string;
  variant: string;
  conditions: Array<{ code: string; label: string }>;
}) {
  const [condition, setCondition] = useState(
    conditions.some((item) => item.code === 'NM') ? 'NM' : (conditions[0]?.code ?? 'NM'),
  );
  const [quantity, setQuantity] = useState('1');
  const [message, setMessage] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);

  return (
    <form
      className="mt-3 flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        setNeedsLogin(false);
        void fetch(buildApiUrl('/collection/cards'), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            cardId,
            variant,
            condition,
            quantity: Number(quantity),
          }),
        }).then(async (response) => {
          if (response.status === 401) {
            setNeedsLogin(true);
            return;
          }
          if (!response.ok) {
            setMessage('Ajout impossible.');
            return;
          }
          setMessage('Ajouté à la collection.');
        });
      }}
    >
      <label className="text-sm text-slate-700">
        État
        <select
          value={condition}
          onChange={(event) => setCondition(event.target.value)}
          className="mt-1 block rounded-md border border-slate-300 bg-white px-2 py-1.5"
        >
          {conditions.map((item) => (
            <option key={item.code} value={item.code}>
              {item.code} · {item.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm text-slate-700">
        Quantité
        <input
          type="number"
          min={1}
          max={9999}
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          className="mt-1 block w-20 rounded-md border border-slate-300 px-2 py-1.5"
        />
      </label>
      <button
        type="submit"
        className="rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800"
      >
        Ajouter à la collection
      </button>
      {needsLogin ? (
        <Link href="/login?next=/collection" className="text-sm font-medium text-sky-800">
          Connectez-vous pour ajouter
        </Link>
      ) : null}
      {message ? <p className="text-sm text-slate-600">{message}</p> : null}
    </form>
  );
}

export function CollectionAddSealed({ sealedProductId }: { sealedProductId: string }) {
  const [quantity, setQuantity] = useState('1');
  const [message, setMessage] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);

  return (
    <form
      className="mt-4 flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        setNeedsLogin(false);
        void fetch(buildApiUrl('/collection/sealed'), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            sealedProductId,
            quantity: Number(quantity),
          }),
        }).then(async (response) => {
          if (response.status === 401) {
            setNeedsLogin(true);
            return;
          }
          if (!response.ok) {
            setMessage('Ajout impossible.');
            return;
          }
          setMessage('Ajouté à la collection.');
        });
      }}
    >
      <label className="text-sm text-slate-700">
        Quantité
        <input
          type="number"
          min={1}
          max={9999}
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          className="mt-1 block w-20 rounded-md border border-slate-300 px-2 py-1.5"
        />
      </label>
      <button
        type="submit"
        className="rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800"
      >
        Ajouter à la collection
      </button>
      {needsLogin ? (
        <Link href="/login?next=/collection" className="text-sm font-medium text-sky-800">
          Connectez-vous pour ajouter
        </Link>
      ) : null}
      {message ? <p className="text-sm text-slate-600">{message}</p> : null}
    </form>
  );
}
