import { apiFetch, ApiError } from './client';
import type { Cart } from './types';

export async function getCart(cartId: string): Promise<Cart | null> {
  try {
    // Корзина персональная — только живой запрос, без кэша.
    return await apiFetch<Cart>(`/carts/${cartId}`, { cache: 'no-store' });
  } catch (e) {
    // Протухший cartId в cookie — обычное дело, считаем «корзины нет».
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}
