import Link from 'next/link';
import { ResetPasswordForm } from '@/components/reset-password-form';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium tracking-wide text-sky-700 uppercase">Compte</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Nouveau mot de passe</h1>
      {params.token ? (
        <ResetPasswordForm token={params.token} />
      ) : (
        <p className="mt-4 text-slate-600">Le lien de réinitialisation est incomplet.</p>
      )}
      <p className="mt-6 text-sm text-slate-600">
        <Link href="/login" className="font-medium text-sky-800">
          Retour à la connexion
        </Link>
      </p>
    </main>
  );
}
