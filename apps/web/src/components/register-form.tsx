'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { buildApiUrl } from '@/lib/api';
import { readApiError } from '@/lib/api-error';
import { hasErrors, validateRegister } from '@/lib/validation';

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const displayName = String(form.get('displayName') ?? '');
    const email = String(form.get('email') ?? '');
    const password = String(form.get('password') ?? '');
    const fieldErrors = validateRegister({ email, password, displayName });
    if (hasErrors(fieldErrors)) {
      setError(
        fieldErrors.displayName ??
          fieldErrors.email ??
          fieldErrors.password ??
          'Formulaire invalide',
      );
      return;
    }

    setPending(true);
    setError(null);
    const response = await fetch(buildApiUrl('/auth/register'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      }),
    });
    setPending(false);
    if (!response.ok) {
      setError(await readApiError(response));
      return;
    }
    router.push('/login?registered=1');
    router.refresh();
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-8 space-y-4">
      {error ? (
        <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          {error}
        </p>
      ) : null}
      <label className="block text-sm font-medium text-zinc-300">
        Nom affiché
        <input
          name="displayName"
          type="text"
          autoComplete="nickname"
          required
          minLength={2}
          maxLength={80}
          className="field"
        />
      </label>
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
          autoComplete="new-password"
          required
          minLength={10}
          className="field"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="w-full btn disabled:opacity-60"
      >
        Créer le compte
      </button>
    </form>
  );
}
