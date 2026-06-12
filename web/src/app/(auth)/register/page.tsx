import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/auth-form';

export const metadata: Metadata = {
  title: 'Регистрация',
};

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Регистрация</h1>
      <AuthForm mode="register" />
    </>
  );
}
