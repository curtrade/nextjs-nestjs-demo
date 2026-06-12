'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { cookies } from 'next/headers';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { Review } from '@/lib/api/types';

export interface ReviewFormState {
  error: string | null;
  success: boolean;
}

// Сигнатура под useActionState: (prevState, formData).
// slug фиксируется заранее через .bind(null, slug) в компоненте.
export async function addReview(
  slug: string,
  _prev: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;
  if (!token) return { error: 'Войдите, чтобы оставить отзыв', success: false };

  try {
    await apiFetch<Review>(`/products/${slug}/reviews`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        rating: Number(formData.get('rating')),
        text: formData.get('text'),
      }),
    });
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 401) {
        return { error: 'Войдите, чтобы оставить отзыв', success: false };
      }
      return { error: e.message, success: false };
    }
    throw e;
  }

  // Автор должен увидеть свой отзыв сразу (read-your-own-writes):
  // updateTag немедленно сбрасывает кэш товара (рейтинг!), а
  // revalidatePath обновляет страницу в Router Cache браузера.
  updateTag(`product-${slug}`);
  revalidatePath(`/products/${slug}`);
  return { error: null, success: true };
}
