import Link from 'next/link';
import { RegisterForm } from '@/components/register-form';

export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <p className="eyebrow">Compte</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Inscription</h1>
      <p className="mt-3 text-zinc-400">Le compte créé a le rôle collectionneur.</p>
      <RegisterForm />
      <p className="mt-6 text-sm text-zinc-400">
        Déjà inscrit ?{' '}
        <Link href="/login" className="link">
          Se connecter
        </Link>
      </p>
    </main>
  );
}
