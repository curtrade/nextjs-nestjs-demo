'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { removeCartItem, updateCartItem } from '@/lib/actions/cart';
import type { Cart } from '@/lib/api/types';
import { useCart } from '@/lib/cart-context';
import { Price } from '@/components/product/price';

export function CartItems({ initialCart }: { initialCart: Cart }) {
  const [cart, setCart] = useState(initialCart);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { setCount } = useCart();

  function apply(action: () => Promise<Cart>) {
    setError(null);
    startTransition(async () => {
      try {
        const next = await action();
        setCart(next);
        setCount(next.totalQuantity);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : 'Не удалось обновить корзину',
        );
      }
    });
  }

  if (cart.items.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
        Корзина пуста.{' '}
        <Link
          href="/products"
          className="font-medium text-teal-700 hover:underline"
        >
          В каталог
        </Link>
      </p>
    );
  }

  const stepperButton =
    'flex h-8 w-8 items-center justify-center rounded-full border border-zinc-300 transition-colors hover:border-teal-600 disabled:opacity-40';

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_320px]">
      <ul className="space-y-4">
        {cart.items.map((item) => (
          <li
            key={item.id}
            className="flex gap-4 rounded-2xl border border-zinc-200 bg-white p-4"
          >
            <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-zinc-100">
              <Image
                src={item.product.imageUrl}
                alt={item.product.title}
                fill
                sizes="96px"
                className="object-cover"
              />
            </div>

            <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
              <div>
                <Link
                  href={`/products/${item.product.slug}`}
                  className="font-medium hover:text-teal-700"
                >
                  {item.product.title}
                </Link>
                <Price
                  kopecks={item.product.price}
                  className="mt-1 block text-sm text-zinc-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={`Уменьшить количество: ${item.product.title}`}
                  onClick={() =>
                    apply(() => updateCartItem(item.id, item.quantity - 1))
                  }
                  disabled={isPending || item.quantity <= 1}
                  className={stepperButton}
                >
                  −
                </button>
                <span className="w-8 text-center">{item.quantity}</span>
                <button
                  type="button"
                  aria-label={`Увеличить количество: ${item.product.title}`}
                  onClick={() =>
                    apply(() => updateCartItem(item.id, item.quantity + 1))
                  }
                  disabled={isPending}
                  className={stepperButton}
                >
                  +
                </button>
              </div>

              <Price
                kopecks={item.product.price * item.quantity}
                className="font-semibold"
              />

              <button
                type="button"
                aria-label={`Удалить: ${item.product.title}`}
                onClick={() => apply(() => removeCartItem(item.id))}
                disabled={isPending}
                className="text-sm text-zinc-400 transition-colors hover:text-red-600 disabled:opacity-40"
              >
                Удалить
              </button>
            </div>
          </li>
        ))}
      </ul>

      <aside className="rounded-2xl border border-zinc-200 bg-white p-6">
        <h2 className="text-lg font-bold">Итого</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-zinc-500">Товары ({cart.totalQuantity})</dt>
            <dd>
              <Price kopecks={cart.totalPrice} />
            </dd>
          </div>
        </dl>
        <div className="mt-4 flex justify-between border-t border-zinc-200 pt-4 font-bold">
          <span>К оплате</span>
          <Price kopecks={cart.totalPrice} />
        </div>
        {/* Оформление заказа появится в главе 10 */}
        <button
          type="button"
          disabled
          title="Оформление появится в главе 10"
          className="mt-6 w-full cursor-not-allowed rounded-full bg-zinc-300 py-3 font-medium text-white"
        >
          Оформить заказ
        </button>
        {error && (
          <p role="alert" className="mt-3 text-sm font-medium text-red-600">
            {error}
          </p>
        )}
      </aside>
    </div>
  );
}
