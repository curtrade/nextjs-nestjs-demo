import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { Cart } from '@/lib/api/types';

// BFF-прокси для клиентских компонентов: браузер не знает ни адрес
// NestJS API, ни cartId (он в httpOnly-cookie) — спрашивает у нас.
export async function GET() {
  const cookieStore = await cookies();
  const cartId = cookieStore.get('cartId')?.value;
  if (!cartId) return NextResponse.json(null);
  try {
    const cart = await apiFetch<Cart>(`/carts/${cartId}`, {
      cache: 'no-store',
    });
    return NextResponse.json(cart);
  } catch (e) {
    // Корзина могла исчезнуть (оформлен заказ, чистка БД) — это не ошибка.
    if (e instanceof ApiError && e.status === 404)
      return NextResponse.json(null);
    throw e;
  }
}
