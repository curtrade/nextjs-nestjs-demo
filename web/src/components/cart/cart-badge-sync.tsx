'use client';

import { useEffect } from 'react';
import { useCart } from '@/lib/cart-context';

// После checkout корзина удалена, но CartProvider не перемонтируется:
// redirect из server action — мягкая клиентская навигация. Этот невидимый
// компонент на странице заказа сверяет бейдж с сервером (станет 0).
export function CartBadgeSync() {
  const { setCount } = useCart();

  useEffect(() => {
    let cancelled = false;
    fetch('/api/cart')
      .then((res) => (res.ok ? res.json() : null))
      .then((cart: { totalQuantity: number } | null) => {
        if (!cancelled) setCount(cart?.totalQuantity ?? 0);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [setCount]);

  return null;
}
