import { apiFetch } from './client';
import type { ProductDetail, ProductsPage } from './types';

export interface ProductsQuery {
  search?: string;
  category?: string;
  sort?: 'newest' | 'price_asc' | 'price_desc';
  page?: number;
  limit?: number;
}

export function getProducts(params: ProductsQuery = {}): Promise<ProductsPage> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) query.set(key, String(value));
  }
  const qs = query.toString();
  // Список товаров зависит от поиска/фильтров и часто меняется — не кэшируем.
  return apiFetch<ProductsPage>(`/products${qs ? `?${qs}` : ''}`, {
    cache: 'no-store',
  });
}

export function getProduct(slug: string): Promise<ProductDetail> {
  // Карточка товара меняется редко — ISR на 5 минут,
  // тег для точечного сброса после мутаций (например, нового отзыва).
  return apiFetch<ProductDetail>(`/products/${slug}`, {
    next: { revalidate: 300, tags: [`product-${slug}`] },
  });
}
