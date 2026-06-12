'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import type { Category } from '@/lib/api/types';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Сначала новые' },
  { value: 'price_asc', label: 'Сначала дешёвые' },
  { value: 'price_desc', label: 'Сначала дорогие' },
];

export function Filters({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function update(key: 'category' | 'sort', value: string) {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    // Смена фильтра — всегда с первой страницы.
    params.delete('page');
    router.replace(`/products?${params.toString()}`);
  }

  const selectClass =
    'rounded-full border border-zinc-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-teal-600';

  return (
    <div className="flex flex-wrap gap-3">
      <select
        aria-label="Категория"
        value={searchParams.get('category') ?? ''}
        onChange={(e) => update('category', e.target.value)}
        className={selectClass}
      >
        <option value="">Все категории</option>
        {categories.map((category) => (
          <option key={category.id} value={category.slug}>
            {category.name}
          </option>
        ))}
      </select>

      <select
        aria-label="Сортировка"
        value={searchParams.get('sort') ?? 'newest'}
        onChange={(e) => update('sort', e.target.value)}
        className={selectClass}
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
