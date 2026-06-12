import { cookies } from 'next/headers';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { AuthUser } from '@/lib/api/types';

export async function getToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get('token')?.value;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = await getToken();
  if (!token) return null;
  try {
    return await apiFetch<AuthUser>('/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
  } catch (e) {
    // Просроченный или подделанный токен — это «не залогинен», не авария.
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}
