'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { addReview, type ReviewFormState } from '@/lib/actions/reviews';

const initialState: ReviewFormState = { error: null, success: false };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full bg-teal-600 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
    >
      {pending ? 'Отправляем…' : 'Оставить отзыв'}
    </button>
  );
}

export function ReviewForm({ slug }: { slug: string }) {
  // bind фиксирует slug первым аргументом — useActionState получит
  // привычную пару (prevState, formData).
  const [state, formAction] = useActionState(
    addReview.bind(null, slug),
    initialState,
  );

  if (state.success) {
    return (
      <p className="rounded-2xl bg-teal-50 p-5 text-sm font-medium text-teal-800">
        Спасибо! Отзыв опубликован.
      </p>
    );
  }

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-zinc-200 bg-white p-5"
    >
      <fieldset className="mb-4">
        <legend className="mb-2 text-sm font-medium">Оценка</legend>
        <div className="flex gap-3">
          {[5, 4, 3, 2, 1].map((value) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-1 text-sm"
            >
              <input
                type="radio"
                name="rating"
                value={value}
                required
                defaultChecked={value === 5}
                className="accent-teal-600"
              />
              {value}
            </label>
          ))}
        </div>
      </fieldset>

      <label htmlFor="review-text" className="mb-1 block text-sm font-medium">
        Отзыв
      </label>
      <textarea
        id="review-text"
        name="text"
        required
        minLength={3}
        rows={3}
        placeholder="Поделитесь впечатлениями"
        className="mb-4 w-full rounded-xl border border-zinc-300 px-4 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
      />

      {state.error && (
        <p role="alert" className="mb-3 text-sm font-medium text-red-600">
          {state.error}
        </p>
      )}

      <SubmitButton />
    </form>
  );
}
