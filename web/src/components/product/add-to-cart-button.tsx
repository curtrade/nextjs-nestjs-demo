'use client';

import { useState, useTransition } from 'react';
import { addToCart } from '@/lib/actions/cart';
import { useCart } from '@/lib/cart-context';

export function AddToCartButton({ productId }: { productId: string }) {
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { setCount } = useCart();

  function changeQuantity(delta: number) {
    setQuantity((current) => Math.max(1, current + delta));
    setAdded(false);
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await addToCart(productId, quantity);
        if ('error' in result) {
          setError(result.error);
          return;
        }
        // Обновляем бейдж из ответа action — без повторного fetch.
        setCount(result.cart.totalQuantity);
        setAdded(true);
      } catch {
        // Сюда попадает только сбой самого вызова action (сеть, сервер):
        // его сообщение в production замаскировано и бесполезно.
        setError('Не удалось добавить в корзину');
      }
    });
  }

  const stepperButton =
    'flex h-10 w-10 items-center justify-center rounded-full border border-zinc-300 text-lg transition-colors hover:border-teal-600 disabled:opacity-40';

  return (
    <div className="mt-8">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Уменьшить количество"
            onClick={() => changeQuantity(-1)}
            disabled={isPending || quantity <= 1}
            className={stepperButton}
          >
            −
          </button>
          <span className="w-8 text-center font-medium" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            aria-label="Увеличить количество"
            onClick={() => changeQuantity(1)}
            disabled={isPending}
            className={stepperButton}
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={submit}
          disabled={isPending}
          className="rounded-full bg-teal-600 px-8 py-3 font-medium text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
        >
          {isPending ? 'Добавляем…' : 'В корзину'}
        </button>
      </div>

      {added && !isPending && (
        <p className="mt-3 text-sm font-medium text-teal-700">
          Добавлено в корзину
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
