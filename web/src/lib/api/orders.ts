import { apiFetch } from './client';
import type { Order } from './types';

// Заказы — приватные данные под токеном: только живые запросы.

export function getOrders(token: string): Promise<Order[]> {
  return apiFetch<Order[]>('/orders', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
}

export function getOrder(token: string, id: string): Promise<Order> {
  return apiFetch<Order>(`/orders/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
}
