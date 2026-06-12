# Глава 06. searchParams, фильтры и стриминг

## Цель главы

Полноценный каталог `/products`: поиск с debounce, фильтр по категории,
сортировка и пагинация — всё состояние в URL. Плюс два вида стриминга:
`loading.tsx` для маршрута и ручной `<Suspense>` для медленных отзывов
на странице товара. И первый настоящий `'use client'`.

## Состояние фильтров живёт в URL

Можно было бы держать поиск и фильтры в `useState`. Но тогда ссылку «ноутбуки,
сначала дешёвые» нельзя отправить другу, открыть в новой вкладке, она не
переживёт F5, и поисковики её не проиндексируют. Поэтому источник истины —
сам URL:

```
/products?search=book&category=laptops&sort=price_asc&page=2
```

Сервер читает параметры и отдаёт уже отфильтрованные данные; клиентские
компоненты лишь *меняют URL*.

## Серверная часть: searchParams

`src/app/products/page.tsx`:

```tsx
import type { Metadata } from 'next';
import { getCategories } from '@/lib/api/categories';
import { getProducts, type ProductsQuery } from '@/lib/api/products';
import { Filters } from '@/components/catalog/filters';
import { Pagination } from '@/components/catalog/pagination';
import { SearchInput } from '@/components/catalog/search-input';
import { ProductGrid } from '@/components/product/product-grid';

export const metadata: Metadata = {
  title: 'Каталог',
};

const SORTS = ['newest', 'price_asc', 'price_desc'] as const;

type CatalogSearchParams = {
  search?: string;
  category?: string;
  sort?: string;
  page?: string;
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const params = await searchParams;

  // searchParams приходят из URL и не заслуживают доверия — нормализуем.
  const sort = SORTS.includes(params.sort as (typeof SORTS)[number])
    ? (params.sort as ProductsQuery['sort'])
    : undefined;
  const page = Math.max(1, Number(params.page) || 1);

  const [data, categories] = await Promise.all([
    getProducts({
      search: params.search,
      category: params.category,
      sort,
      page,
    }),
    getCategories(),
  ]);

  return (
    <div className="py-4">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Каталог</h1>

      <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="md:max-w-sm md:flex-1">
          <SearchInput />
        </div>
        <Filters categories={categories} />
      </div>

      <p className="mb-4 text-sm text-zinc-500">Найдено: {data.total}</p>

      <ProductGrid products={data.items} />

      <Pagination page={data.page} pages={data.pages} searchParams={params} />
    </div>
  );
}
```

Знакомая история: `searchParams`, как и `params` в главе 04, — **Promise**.
Чтение `searchParams` делает маршрут динамическим (ƒ) — у нас он и так
динамический из-за `no-store`. Значения из URL валидируем: кривой `sort`
отбрасываем, `page` приводим к числу ≥ 1 — никогда не передавайте сырой
пользовательский ввод дальше как есть.

## Первый 'use client': поиск с debounce

Полю поиска нужны `useState` и обработчики — серверный компонент так не умеет.
Директива `'use client'` первой строкой файла переводит компонент (и всё, что
он импортирует) на клиент.

Но сначала — тест, по TDD. Debounce — это логика: «не дёргай навигацию на
каждый символ, подожди паузу 300 мс». `src/components/catalog/search-input.test.tsx`:

```tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchInput } from './search-input';

const replace = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams('category=laptops&page=2'),
}));

function type(value: string) {
  fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
}

describe('SearchInput', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    replace.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('не дёргает router на каждый символ — ждёт паузу 300 мс (debounce)', () => {
    render(<SearchInput />);

    // Пользователь печатает четыре символа подряд.
    type('a');
    type('ae');
    type('aer');
    type('aero');
    expect(replace).not.toHaveBeenCalled();

    // Пауза меньше debounce — навигации всё ещё нет.
    vi.advanceTimersByTime(200);
    expect(replace).not.toHaveBeenCalled();

    // Пауза добралась до 300 мс — одна навигация, не четыре.
    vi.advanceTimersByTime(100);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it('сохраняет прочие параметры, пишет search и сбрасывает page', () => {
    render(<SearchInput />);

    type('aero');
    vi.advanceTimersByTime(300);

    expect(replace).toHaveBeenCalledWith(
      '/products?category=laptops&search=aero',
    );
  });

  it('удаляет search из URL, когда поле очистили', () => {
    render(<SearchInput />);

    type('aero');
    vi.advanceTimersByTime(300);
    type('');
    vi.advanceTimersByTime(300);

    expect(replace).toHaveBeenLastCalledWith('/products?category=laptops');
  });
});
```

Приёмы:

- **`vi.mock('next/navigation')`** — в jsdom нет роутера Next, подменяем хуки:
  `useRouter` возвращает шпиона `replace`, `useSearchParams` — заранее заданные
  параметры.
- **`vi.useFakeTimers()`** — тест не ждёт настоящие 300 мс, время проматывается
  мгновенно `advanceTimersByTime`.
- **`fireEvent.change` вместо `userEvent.type`**: у `userEvent` собственные
  внутренние задержки, которые плохо дружат с фейковыми таймерами (тесты
  зависают до таймаута). Для юнит-теста debounce достаточно голых
  change-событий; `userEvent` вернётся в главе 14 там, где он уместен.

Запускаем — красная фаза (модуля нет). Теперь реализация,
`src/components/catalog/search-input.tsx`:

```tsx
'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const DEBOUNCE_MS = 300;

export function SearchInput() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(searchParams.get('search') ?? '');
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Несработавший таймер не должен пережить размонтирование.
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.value;
    setValue(next);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      const params = new URLSearchParams(searchParams);
      if (next) {
        params.set('search', next);
      } else {
        params.delete('search');
      }
      // Новый поиск — всегда с первой страницы.
      params.delete('page');
      router.replace(`/products?${params.toString()}`);
    }, DEBOUNCE_MS);
  }

  return (
    <input
      type="search"
      value={value}
      onChange={onChange}
      placeholder="Поиск по каталогу…"
      aria-label="Поиск по каталогу"
      className="w-full rounded-full border border-zinc-300 bg-white px-5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
    />
  );
}
```

Зелёная фаза: `npm run test` — 6 passed.

Разбор:

- **`useSearchParams`** отдаёт текущие параметры URL; копируем их
  (`new URLSearchParams(searchParams)`), меняем только своё и собираем новый URL —
  так поиск не затирает выбранную категорию.
- **`router.replace`** вместо `push`: каждое нажатие клавиши не должно
  создавать запись в истории браузера, иначе кнопка «назад» превратится в ад.
- Дальше произойдёт магия App Router: смена URL → сервер перерендерит страницу
  с новыми `searchParams` → готовый список приедет без перезагрузки.

Попутная находка для `vitest.config.ts`: React Testing Library убирает
отрендеренное между тестами только если видит **глобальный** `afterEach`.
Включаем `globals: true`, иначе второй тест найдёт два поля поиска:

```ts
  test: {
    environment: 'jsdom',
    // Глобальные describe/it/afterEach: без них React Testing Library
    // не может зарегистрировать auto-cleanup между тестами.
    globals: true,
    // …
  },
```

## Filters и Pagination

Селекты категории и сортировки — тот же приём, что и поиск, но без debounce
(`src/components/catalog/filters.tsx`):

```tsx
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
```

Интересная деталь: список категорий Filters получает **пропсом от серверного
компонента**. Клиентскому компоненту не нужно ничего фетчить — сервер уже всё
знает. Главное правило границы: пропсы из server в client должны быть
сериализуемы (объекты, массивы, примитивы — да; функции, классы — нет).

Пагинация интерактивности не требует — это просто ссылки, поэтому компонент
серверный (`src/components/catalog/pagination.tsx`):

```tsx
import Link from 'next/link';

export function Pagination({
  page,
  pages,
  searchParams,
}: {
  page: number;
  pages: number;
  searchParams: Record<string, string | undefined>;
}) {
  if (pages <= 1) return null;

  function hrefFor(target: number): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (value) params.set(key, value);
    }
    params.set('page', String(target));
    return `/products?${params.toString()}`;
  }

  return (
    <nav
      aria-label="Страницы каталога"
      className="mt-10 flex justify-center gap-2"
    >
      {Array.from({ length: pages }, (_, i) => i + 1).map((target) =>
        target === page ? (
          <span
            key={target}
            aria-current="page"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-600 text-sm font-medium text-white"
          >
            {target}
          </span>
        ) : (
          <Link
            key={target}
            href={hrefFor(target)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-300 bg-white text-sm font-medium transition-colors hover:border-teal-600 hover:text-teal-700"
          >
            {target}
          </Link>
        ),
      )}
    </nav>
  );
}
```

## loading.tsx: скелетон маршрута

Пока сервер собирает данные каталога, пользователь не должен смотреть на
застывший экран. Файл `loading.tsx` рядом с `page.tsx` — это автоматический
Suspense-fallback всего маршрута:

```tsx
import { Skeleton } from '@/components/ui/skeleton';

// Suspense-fallback всего маршрута /products: показывается мгновенно,
// пока серверный компонент ждёт данные.
export default function ProductsLoading() {
  return (
    <div className="py-4">
      <Skeleton className="mb-6 h-9 w-44" />
      <div className="mb-8 flex flex-col gap-3 md:flex-row">
        <Skeleton className="h-10 md:max-w-sm md:flex-1" />
        <Skeleton className="h-10 w-64" />
      </div>
      <Skeleton className="mb-4 h-5 w-28" />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-80" />
        ))}
      </div>
    </div>
  );
}
```

И копеечный переиспользуемый кирпичик `src/components/ui/skeleton.tsx`:

```tsx
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`animate-pulse rounded-2xl bg-zinc-200 ${className ?? ''}`}
    />
  );
}
```

Скелетон повторяет геометрию настоящей страницы — заголовок, панель фильтров,
грид 8 карточек — чтобы при загрузке ничего не прыгало.

## Ручной Suspense: стриминг отзывов

Помните 800-миллисекундную задержку отзывов из главы 00? Если просто дописать
`await getReviews(slug)` на страницу товара — **вся страница** будет ждать
лишние 800 мс. Стриминг решает проблему: отправляем готовую часть HTML сразу,
а медленную — когда доедет.

Запрос (`src/lib/api/reviews.ts`):

```ts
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
```

Асинхронный серверный компонент списка
(`src/components/reviews/reviews-list.tsx`):

```tsx
import { getReviews } from '@/lib/api/reviews';
import { RatingStars } from '@/components/product/rating-stars';
import { Skeleton } from '@/components/ui/skeleton';

export async function ReviewsList({ slug }: { slug: string }) {
  const reviews = await getReviews(slug);

  if (reviews.length === 0) {
    return <p className="text-zinc-500">Отзывов пока нет.</p>;
  }

  return (
    <ul className="space-y-4">
      {reviews.map((review) => (
        <li
          key={review.id}
          className="rounded-2xl border border-zinc-200 bg-white p-5"
        >
          <div className="flex items-center justify-between gap-4">
            <span className="font-medium">{review.user.name}</span>
            <time dateTime={review.createdAt} className="text-sm text-zinc-500">
              {new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long' }).format(
                new Date(review.createdAt),
              )}
            </time>
          </div>
          <div className="mt-1">
            <RatingStars average={review.rating} />
          </div>
          <p className="mt-3 leading-relaxed text-zinc-700">{review.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function ReviewsSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
    </div>
  );
}
```

И врезка на странице товара (`src/app/products/[slug]/page.tsx`):

```tsx
import { Suspense } from 'react';
import {
  ReviewsList,
  ReviewsSkeleton,
} from '@/components/reviews/reviews-list';

// …внутри разметки страницы, после блока с описанием:

<section className="mt-14">
  <h2 className="mb-6 text-2xl font-bold tracking-tight">Отзывы</h2>
  {/* API отдаёт отзывы с задержкой ~800 мс. Suspense позволяет
      отправить страницу сразу, а отзывы достримить позже. */}
  <Suspense fallback={<ReviewsSkeleton />}>
    <ReviewsList slug={slug} />
  </Suspense>
</section>
```

Обратите внимание: `await getReviews()` находится **внутри** `ReviewsList`,
а не на странице. Страница рендерится не дожидаясь его, на месте отзывов
уезжает скелетон, и тем же HTTP-соединением через ~800 мс достримливается
готовый список. Видно даже в curl:

```bash
$ curl -s -o /dev/null -w 'ttfb=%{time_starttransfer}s total=%{time_total}s\n' \
    localhost:3000/products/aerobook-14
ttfb=0.17s total=1.01s
```

Первые байты (вся страница со скелетоном) — через 170 мс, полный документ
(с отзывами) — через секунду. В браузере это выглядит как мгновенная страница,
на которой через мгновение проявляются отзывы. JavaScript для этого не нужен —
это чистый HTML-стриминг.

### Цена вопроса: прощай, SSG

Запустите `npm run build`:

```
Route (app)
┌ ƒ /
├ ○ /_not-found
├ ƒ /products
└ ƒ /products/[slug]
```

Страница товара была `●` (SSG, глава 04), а стала `ƒ` — `no-store`-fetch
отзывов сделал маршрут динамическим, как мы и предсказывали в главе 05.
Это осознанный размен: свежие отзывы + стриминг в обмен на пререндер.
Данные самого товара по-прежнему берутся из Data Cache (revalidate 300) —
динамический рендер не означает «всё заново».

## CSR bailout: подводный камень useSearchParams

`useSearchParams` в клиентском компоненте имеет неприятное свойство: если
компонент рендерится при пререндере страницы **вне** Suspense-границы, Next
выкидывает в консоль ошибку и переводит всю страницу в клиентский рендер
(CSR bailout) — HTML приедет пустым. У нас всё в порядке без дополнительных
усилий: `SearchInput` и `Filters` живут на динамической странице под
`loading.tsx` (а это и есть Suspense-граница маршрута). Но если перенесёте
компонент с `useSearchParams` на статическую страницу — оборачивайте его
в `<Suspense>` вручную. Запомните симптом: «Entire page deopted into
client-side rendering» в выводе сборки.

## Что мы узнали

- Состояние фильтров храним в URL: шарится, переживает F5, индексируется.
- `searchParams` — Promise; значения из URL обязательно валидируем.
- `'use client'` — для компонентов с состоянием и событиями; границу проводим
  как можно ниже (поле поиска, а не вся страница).
- Debounce: таймер в `useRef`, сброс прошлого таймера на каждый ввод, очистка
  в `useEffect`; тестируется fake timers + `fireEvent` (без `userEvent`).
- `router.replace` для фильтров (не засорять историю), сброс `page` при
  любой смене условий.
- `loading.tsx` — Suspense всего маршрута; ручной `<Suspense>` — стриминг
  отдельного медленного блока тем же соединением.
- `no-store` внутри Suspense всё равно делает маршрут динамическим — SSG
  страницы товара ушёл осознанно.
- RTL требует `globals: true` в vitest-конфиге для auto-cleanup.

## Документация

- searchParams: <https://nextjs.org/docs/app/api-reference/file-conventions/page>
- useSearchParams и CSR bailout: <https://nextjs.org/docs/app/api-reference/functions/use-search-params>
- loading.tsx: <https://nextjs.org/docs/app/api-reference/file-conventions/loading>
- Стриминг: <https://nextjs.org/docs/app/guides/streaming>
