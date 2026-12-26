'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { buildApiUrl } from '@/lib/api';
import { readApiError } from '@/lib/api-error';

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [resetPath, setResetPath] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email') ?? '');
    setPending(true);
    setError(null);
    const response = await fetch(buildApiUrl('/auth/password/forgot'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    setPending(false);
    if (!response.ok) {
      setError(await readApiError(response));
      return;
    }
    const body = (await response.json()) as {
      message: string;
      resetPath?: string;
      delivery?: 'email' | 'link' | 'none';
    };
    setMessage(body.message);
    setResetPath(body.delivery === 'email' ? null : (body.resetPath ?? null));
  }

  return (
    <form className="mt-6 grid gap-4" onSubmit={(event) => void onSubmit(event)}>
      <label className="text-sm text-slate-700">
        E-mail
        <input
          name="email"
          type="email"
          required
          className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
      >
        Créer le lien
      </button>
      {error ? (
        <p role="alert" className="text-sm text-rose-800">
          {error}
        </p>
      ) : null}
      {message ? <p className="text-sm text-slate-700">{message}</p> : null}
      {resetPath ? (
        <p className="text-sm text-slate-700">
          Aucun e-mail n’est configuré sur cette installation.{' '}
          <Link href={resetPath} className="font-medium text-sky-800 hover:underline">
            Ouvrir le lien de réinitialisation
          </Link>
        </p>
      ) : null}
    </form>
  );
}
