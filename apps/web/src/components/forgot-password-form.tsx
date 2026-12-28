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
      <label className="text-sm text-zinc-300">
        E-mail
        <input
          name="email"
          type="email"
          required
          className="field"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="btn text-sm disabled:opacity-60"
      >
        Créer le lien
      </button>
      {error ? (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      ) : null}
      {message ? <p className="text-sm text-zinc-300">{message}</p> : null}
      {resetPath ? (
        <p className="text-sm text-zinc-300">
          Aucun e-mail n’est configuré sur cette installation.{' '}
          <Link href={resetPath} className="link">
            Ouvrir le lien de réinitialisation
          </Link>
        </p>
      ) : null}
    </form>
  );
}
