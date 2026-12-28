'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { buildApiUrl } from '@/lib/api';
import { readApiError } from '@/lib/api-error';
import { hasErrors, validateLogin } from '@/lib/validation';

export function LoginForm({ registered, nextPath }: { registered: boolean; nextPath: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '');
    const password = String(form.get('password') ?? '');
    const fieldErrors = validateLogin({ email, password });
    if (hasErrors(fieldErrors)) {
      setError(fieldErrors.email ?? fieldErrors.password ?? 'Formulaire invalide');
      return;
    }

    setPending(true);
    setError(null);
    const response = await fetch(buildApiUrl('/auth/login'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
    });
    setPending(false);
    if (!response.ok) {
      setError(await readApiError(response));
      return;
    }
    router.push(nextPath);
    router.refresh();
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-8 space-y-4">
      {registered ? (
        <p className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
          Compte créé. Vous pouvez vous connecter.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-zinc-300">
        E-mail
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="field"
        />
      </label>
      <label className="block text-sm font-medium text-zinc-300">
        Mot de passe
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="field"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="w-full btn disabled:opacity-60"
      >
        Se connecter
      </button>
    </form>
  );
}
