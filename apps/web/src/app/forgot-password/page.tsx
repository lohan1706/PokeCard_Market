import Link from 'next/link';
import { ForgotPasswordForm } from '@/components/forgot-password-form';

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium tracking-wide text-sky-700 uppercase">Compte</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Mot de passe oublié</h1>
      <p className="mt-3 text-slate-600">
        Indiquez l’adresse du compte. Si elle existe, un lien de réinitialisation est créé.
      </p>
      <ForgotPasswordForm />
      <p className="mt-6 text-sm text-slate-600">
        <Link href="/login" className="font-medium text-sky-800">
          Retour à la connexion
        </Link>
      </p>
    </main>
  );
}
