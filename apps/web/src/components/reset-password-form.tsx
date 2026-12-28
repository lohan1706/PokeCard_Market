'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { buildApiUrl } from '@/lib/api';
import { readApiError } from '@/lib/api-error';

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password') ?? '');
    setPending(true);
    setError(null);
    const response = await fetch(buildApiUrl('/auth/password/reset'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, password }),
    });
    setPending(false);
    if (!response.ok) {
      setError(await readApiError(response));
      return;
    }
    router.push('/login');
  }

  return (
    <form className="mt-6 grid gap-4" onSubmit={(event) => void onSubmit(event)}>
      <label className="text-sm text-zinc-300">
        Nouveau mot de passe
        <input
          name="password"
          type="password"
          required
          minLength={10}
          className="field"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="btn text-sm disabled:opacity-60"
      >
        Enregistrer
      </button>
      {error ? (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      ) : null}
    </form>
  );
}
