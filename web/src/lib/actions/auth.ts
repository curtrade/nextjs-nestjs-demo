'use server';

import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { apiFetch, ApiError } from '@/lib/api/client';
import { safeFrom } from '@/lib/safe-from';
import type { AuthResponse } from '@/lib/api/types';

export interface AuthFormState {
  error: string | null;
}

const TOKEN_COOKIE = {
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 7,
};

export async function login(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const auth = await apiFetch<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: formData.get('email'),
        password: formData.get('password'),
      }),
    });
    const cookieStore = await cookies();
    cookieStore.set('token', auth.accessToken, TOKEN_COOKIE);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  // redirect бросает исключение — вызывать строго ВНЕ try/catch,
  // иначе сами же его и поймаем.
  redirect(safeFrom(formData.get('from')) ?? '/account/orders');
}

export async function register(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const auth = await apiFetch<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: formData.get('email'),
        password: formData.get('password'),
        name: formData.get('name'),
      }),
    });
    const cookieStore = await cookies();
    cookieStore.set('token', auth.accessToken, TOKEN_COOKIE);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  redirect('/account/orders');
}

export async function logout(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete('token');
  redirect('/');
}
