'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { Order } from '@/lib/api/types';

export interface CheckoutState {
  error: string | null;
}

export async function checkout(
  _prev: CheckoutState,
  _formData: FormData,
): Promise<CheckoutState> {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;
  const cartId = cookieStore.get('cartId')?.value;

  // Оформление — только для вошедших: после логина вернёмся в корзину.
  if (!token) redirect('/login?from=/cart');
  if (!cartId) redirect('/cart');

  let order: Order | null = null;
  let failure: ApiError | null = null;
  try {
    order = await apiFetch<Order>('/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ cartId }),
    });
  } catch (e) {
    // redirect нельзя вызывать в catch (он работает через исключение),
    // поэтому только запоминаем, что случилось.
    if (e instanceof ApiError) failure = e;
    else throw e;
  }

  if (failure) {
    if (failure.status === 401) redirect('/login?from=/cart');
    // 400 «Корзина пуста» или 404 протухшей корзины — например, заказ
    // уже оформлен в другой вкладке. Мёртвую cookie убираем, страницу
    // обновляем, а сообщение показываем результатом (throw в production
    // маскируется).
    if (failure.status === 404) cookieStore.delete('cartId');
    revalidatePath('/cart');
    return { error: failure.message };
  }
  if (!order) return { error: 'Не удалось оформить заказ' };

  // API удалил корзину вместе с заказом — чистим и cookie.
  cookieStore.delete('cartId');
  revalidatePath('/cart');
  redirect(`/account/orders/${order.id}`);
}
