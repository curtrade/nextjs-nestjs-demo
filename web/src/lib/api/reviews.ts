import { apiFetch } from './client';
import type { Review } from './types';

export function getReviews(slug: string): Promise<Review[]> {
  // Отзывы должны появляться сразу после публикации — не кэшируем.
  // API отвечает с задержкой ~800 мс (REVIEWS_DELAY_MS) — на этом
  // канале хорошо видно Suspense-стриминг.
  return apiFetch<Review[]>(`/products/${slug}/reviews`, {
    cache: 'no-store',
  });
}
