'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { Cart } from '@/lib/api/types';

// Ошибки возвращаем результатом, а не throw: брошенное из action
// исключение Next в production-сборке маскирует обезличенным текстом
// (digest), и клиент не увидит настоящее сообщение API.
export type CartActionResult = { cart: Cart } | { error: string };

const CART_COOKIE = {
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 30,
};

type CookieStore = Awaited<ReturnType<typeof cookies>>;

async function createCart(cookieStore: CookieStore): Promise<string> {
  const cart = await apiFetch<Cart>('/carts', { method: 'POST' });
  // Ставить cookie можно только в server action или route handler —
  // при рендере страницы ответ уже отправляется, заголовки не изменить.
  cookieStore.set('cartId', cart.id, CART_COOKIE);
  return cart.id;
}

async function cartExists(cartId: string): Promise<boolean> {
  try {
    await apiFetch<Cart>(`/carts/${cartId}`, { cache: 'no-store' });
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return false;
    throw e;
  }
}

function postItem(
  cartId: string,
  productId: string,
  quantity: number,
): Promise<Cart> {
  return apiFetch<Cart>(`/carts/${cartId}/items`, {
    method: 'POST',
    body: JSON.stringify({ productId, quantity }),
  });
}

export async function addToCart(
  productId: string,
  quantity: number,
): Promise<CartActionResult> {
  const cookieStore = await cookies();
  try {
    let cartId =
      cookieStore.get('cartId')?.value ?? (await createCart(cookieStore));
    let cart: Cart;
    try {
      cart = await postItem(cartId, productId, quantity);
    } catch (e) {
      // Cookie может указывать на уже несуществующую корзину (оформленный
      // заказ в другой вкладке, повторный сидинг БД) — пересоздаём её
      // и повторяем один раз. 404 самого товара пересоздания не требует.
      const staleCart =
        e instanceof ApiError &&
        e.status === 404 &&
        !(await cartExists(cartId));
      if (!staleCart) throw e;
      cartId = await createCart(cookieStore);
      cart = await postItem(cartId, productId, quantity);
    }
    revalidatePath('/cart');
    return { cart };
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
}

async function mutateItem(
  itemId: string,
  init: { method: 'PATCH' | 'DELETE'; body?: string },
): Promise<CartActionResult> {
  const cookieStore = await cookies();
  const cartId = cookieStore.get('cartId')?.value;
  if (!cartId) return { error: 'Корзина не найдена' };
  try {
    const cart = await apiFetch<Cart>(`/carts/${cartId}/items/${itemId}`, init);
    revalidatePath('/cart');
    return { cart };
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
}

export async function updateCartItem(
  itemId: string,
  quantity: number,
): Promise<CartActionResult> {
  return mutateItem(itemId, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
}

export async function removeCartItem(
  itemId: string,
): Promise<CartActionResult> {
  return mutateItem(itemId, { method: 'DELETE' });
}
