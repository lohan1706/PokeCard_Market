'use client';

import Link from 'next/link';
import { useState } from 'react';
import { buildApiUrl } from '@/lib/api';

export function AlertCreate({
  cardId,
  variant,
  sealedProductId,
}: {
  cardId?: string;
  variant?: string;
  sealedProductId?: string;
}) {
  const [direction, setDirection] = useState<'BELOW' | 'ABOVE'>('BELOW');
  const [threshold, setThreshold] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);

  return (
    <form
      className="mt-3 flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        setNeedsLogin(false);
        void fetch(buildApiUrl('/alerts'), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            cardId,
            variant,
            sealedProductId,
            direction,
            threshold: Number(threshold),
          }),
        }).then(async (response) => {
          if (response.status === 401) {
            setNeedsLogin(true);
            return;
          }
          if (!response.ok) {
            setMessage('Alerte impossible.');
            return;
          }
          setMessage('Alerte enregistrée.');
        });
      }}
    >
      <label className="text-sm text-slate-700">
        Alerte
        <select
          value={direction}
          onChange={(event) => setDirection(event.target.value === 'ABOVE' ? 'ABOVE' : 'BELOW')}
          className="mt-1 block rounded-md border border-slate-300 bg-white px-2 py-1"
        >
          <option value="BELOW">Passe sous</option>
          <option value="ABOVE">Passe au-dessus de</option>
        </select>
      </label>
      <label className="text-sm text-slate-700">
        Seuil (€)
        <input
          type="number"
          min="0.01"
          step="0.01"
          required
          value={threshold}
          onChange={(event) => setThreshold(event.target.value)}
          className="mt-1 block w-28 rounded-md border border-slate-300 px-2 py-1"
        />
      </label>
      <button
        type="submit"
        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
      >
        Créer l’alerte
      </button>
      {message ? <p className="text-sm text-slate-600">{message}</p> : null}
      {needsLogin ? (
        <p className="text-sm text-slate-600">
          <Link href="/login" className="font-medium text-sky-800 hover:underline">
            Connectez-vous
          </Link>{' '}
          pour créer une alerte.
        </p>
      ) : null}
    </form>
  );
}
