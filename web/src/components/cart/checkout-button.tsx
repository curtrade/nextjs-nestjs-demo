'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { checkout } from '@/lib/actions/orders';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-full bg-teal-600 py-3 font-medium text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
    >
      {pending ? 'Оформляем…' : 'Оформить заказ'}
    </button>
  );
}

export function CheckoutButton() {
  // useActionState: успех заканчивается redirect'ом внутри action,
  // сюда возвращаются только ошибки («Корзина пуста», протухшая корзина).
  const [state, formAction] = useActionState(checkout, { error: null });
  return (
    // Форма с action: сработает даже без JavaScript (прогрессивное улучшение).
    <form action={formAction} className="mt-6">
      <SubmitButton />
      {state.error && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-600">
          {state.error}
        </p>
      )}
    </form>
  );
}
