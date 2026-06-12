'use client';

import { useCart } from '@/lib/cart-context';

export function CartBadge() {
  const { count } = useCart();
  if (count === 0) return null;
  return (
    <span
      aria-label={`товаров: ${count}`}
      className="absolute -top-2 -right-3.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-teal-600 px-1 text-[11px] leading-none font-semibold text-white"
    >
      {count}
    </span>
  );
}
