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
      <label className="text-sm text-slate-700">
        Nouveau mot de passe
        <input
          name="password"
          type="password"
          required
          minLength={10}
          className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
      >
        Enregistrer
      </button>
      {error ? (
        <p role="alert" className="text-sm text-rose-800">
          {error}
        </p>
      ) : null}
    </form>
  );
}
