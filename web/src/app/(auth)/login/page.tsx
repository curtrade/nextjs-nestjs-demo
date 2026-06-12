import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';

export const metadata: Metadata = {
  title: 'Вход',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from } = await searchParams;
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Вход</h1>
      <AuthForm mode="login" from={from} />
      <p className="mt-6 rounded-xl bg-zinc-100 p-3 text-center text-xs text-zinc-500">
        Демо-доступ: demo@techshop.dev / Password123
      </p>
    </>
  );
}
