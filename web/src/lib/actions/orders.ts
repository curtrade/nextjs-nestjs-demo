'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { Order } from '@/lib/api/types';

export async function checkout(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;
  const cartId = cookieStore.get('cartId')?.value;

  // Оформление — только для вошедших: после логина вернёмся в корзину.
  if (!token) redirect('/login?from=/cart');
  if (!cartId) redirect('/cart');

  let order: Order;
  let unauthorized = false;
  try {
    order = await apiFetch<Order>('/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ cartId }),
    });
  } catch (e) {
    // redirect нельзя вызывать в catch (он работает через исключение),
    // поэтому только поднимаем флаг.
    if (e instanceof ApiError && e.status === 401) {
      unauthorized = true;
      order = null as never;
    } else {
      throw e;
    }
  }
  if (unauthorized) redirect('/login?from=/cart');

  // API удалил корзину вместе с заказом — чистим и cookie.
  cookieStore.delete('cartId');
  revalidatePath('/cart');
  redirect(`/account/orders/${order.id}`);
}
