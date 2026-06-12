'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { apiFetch } from '@/lib/api/client';
import type { Cart } from '@/lib/api/types';

async function getOrCreateCartId(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get('cartId')?.value;
  if (existing) return existing;
  const cart = await apiFetch<Cart>('/carts', { method: 'POST' });
  // Ставить cookie можно только в server action или route handler —
  // при рендере страницы ответ уже отправляется, заголовки не изменить.
  cookieStore.set('cartId', cart.id, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return cart.id;
}

export async function addToCart(
  productId: string,
  quantity: number,
): Promise<Cart> {
  const cartId = await getOrCreateCartId();
  const cart = await apiFetch<Cart>(`/carts/${cartId}/items`, {
    method: 'POST',
    body: JSON.stringify({ productId, quantity }),
  });
  revalidatePath('/cart');
  return cart;
}

export async function updateCartItem(
  itemId: string,
  quantity: number,
): Promise<Cart> {
  const cookieStore = await cookies();
  const cartId = cookieStore.get('cartId')?.value;
  if (!cartId) throw new Error('Корзина не найдена');
  const cart = await apiFetch<Cart>(`/carts/${cartId}/items/${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
  revalidatePath('/cart');
  return cart;
}

export async function removeCartItem(itemId: string): Promise<Cart> {
  const cookieStore = await cookies();
  const cartId = cookieStore.get('cartId')?.value;
  if (!cartId) throw new Error('Корзина не найдена');
  const cart = await apiFetch<Cart>(`/carts/${cartId}/items/${itemId}`, {
    method: 'DELETE',
  });
  revalidatePath('/cart');
  return cart;
}
