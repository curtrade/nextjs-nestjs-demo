import { apiFetch } from './client';
import type { Category } from './types';

export function getCategories(): Promise<Category[]> {
  // Категории почти не меняются — кэшируем на час,
  // тег позволит сбросить кэш точечно (глава 05).
  return apiFetch<Category[]>('/categories', {
    next: { revalidate: 3600, tags: ['categories'] },
  });
}
