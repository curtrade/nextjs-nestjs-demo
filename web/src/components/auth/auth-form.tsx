'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { login, register, type AuthFormState } from '@/lib/actions/auth';

const initialState: AuthFormState = { error: null };

const inputClass =
  'w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20';

// useFormStatus работает только ВНУТРИ <form> — поэтому кнопка
// вынесена в отдельный компонент.
function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-full bg-teal-600 py-3 font-medium text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
    >
      {pending ? 'Подождите…' : label}
    </button>
  );
}

export function AuthForm({
  mode,
  from,
}: {
  mode: 'login' | 'register';
  from?: string;
}) {
  const action = mode === 'login' ? login : register;
  const [state, formAction] = useActionState(action, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {mode === 'login' && from && (
        <input type="hidden" name="from" value={from} />
      )}

      {mode === 'register' && (
        <div>
          <label htmlFor="name" className="mb-1 block text-sm font-medium">
            Имя
          </label>
          <input
            id="name"
            name="name"
            required
            autoComplete="name"
            className={inputClass}
          />
        </div>
      )}

      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium">
          Пароль
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          className={inputClass}
        />
      </div>

      {state.error && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {state.error}
        </p>
      )}

      <SubmitButton label={mode === 'login' ? 'Войти' : 'Зарегистрироваться'} />

      <p className="text-center text-sm text-zinc-500">
        {mode === 'login' ? (
          <>
            Нет аккаунта?{' '}
            <Link
              href="/register"
              className="font-medium text-teal-700 hover:underline"
            >
              Зарегистрироваться
            </Link>
          </>
        ) : (
          <>
            Уже есть аккаунт?{' '}
            <Link
              href="/login"
              className="font-medium text-teal-700 hover:underline"
            >
              Войти
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
