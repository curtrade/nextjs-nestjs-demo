'use client';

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
  return (
    // Форма с action: сработает даже без JavaScript (прогрессивное улучшение).
    <form action={checkout} className="mt-6">
      <SubmitButton />
    </form>
  );
}
