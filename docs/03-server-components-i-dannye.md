# Глава 03. Server Components и данные: живая главная страница

## Цель главы

Заменить статичную заглушку настоящей главной: категории и новинки из API,
загруженные прямо в серверном компоненте. По пути — слой `lib/api`, параллельные
запросы через `Promise.all` и первые переиспользуемые компоненты товара.

## RSC: fetch прямо в компоненте — это нормально

В «классическом» React данные грузят через `useEffect` + `useState` или
библиотеки вроде React Query: компонент рендерится пустым, потом докачивает
данные и рендерится снова. В App Router компоненты по умолчанию — **React
Server Components (RSC)**: они выполняются на сервере, и им можно просто
объявить `async` и написать `await`:

```tsx
export default async function HomePage() {
  const categories = await getCategories(); // выполняется на сервере
  return <div>…</div>;
}
```

Что это меняет:

- **Нет водопада «загрузился JS → выполнился fetch → перерисовка»** — браузер
  сразу получает готовый HTML с данными.
- **Код запроса не попадает в бандл** — `apiFetch`, URL бэкенда и типы остаются
  на сервере.
- **Безопасность**: токены и внутренние адреса не светятся в браузере (BFF,
  глава 00).

Серверный компонент не имеет состояния (`useState`) и обработчиков событий —
он выполняется один раз на запрос/ревалидацию. Интерактив появится в главе 06
с `'use client'`.

## Слой lib/api: функции-запросы как контракт

Каждой сущности — свой модуль с функциями, которые знают URL, тип ответа
и кэш-стратегию. Компоненты вызывают функции и не знают про HTTP.

`src/lib/api/categories.ts`:

```ts
import { apiFetch } from './client';
import type { Category } from './types';

export function getCategories(): Promise<Category[]> {
  // Категории почти не меняются — кэшируем на час,
  // тег позволит сбросить кэш точечно (глава 05).
  return apiFetch<Category[]>('/categories', {
    next: { revalidate: 3600, tags: ['categories'] },
  });
}
```

`src/lib/api/products.ts`:

```ts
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
```

Обратите внимание на третий аргумент fetch-опций: `cache: 'no-store'` и
`next: { revalidate, tags }` — это управление серверным кэшем Next. Сейчас
просто принимаем выбор на веру, системно разберём в главе 05. `getProduct`
пригодится в главе 04.

## Параллельные запросы: Promise.all против водопада

Наивный вариант загрузки двух независимых наборов данных:

```tsx
const categories = await getCategories();   // ждём 50 мс
const newest = await getProducts({ limit: 8 }); // потом ещё 80 мс
// итого ~130 мс
```

Второй запрос не начнётся, пока не закончится первый — это **водопад**
(waterfall). Запросы независимы, поэтому запускаем их одновременно:

```tsx
const [categories, newest] = await Promise.all([
  getCategories(),
  getProducts({ limit: 8 }),
]);
// итого ~80 мс — по самому медленному
```

Правило: **независимые запросы — всегда параллельно**. Водопад оправдан, только
когда второй запрос зависит от результата первого.

## Компоненты товара

Серверные компоненты свободно компонуются: страница → грид → карточка → цена.
Пропсы — обычные типизированные объекты.

`src/components/product/price.tsx` — единственное место, где копейки становятся
рублями:

```tsx
import { formatPrice } from '@/lib/format';

export function Price({
  kopecks,
  className,
}: {
  kopecks: number;
  className?: string;
}) {
  return <span className={className}>{formatPrice(kopecks)}</span>;
}
```

`src/components/product/product-card.tsx`:

```tsx
import Image from 'next/image';
import Link from 'next/link';
import type { Product } from '@/lib/api/types';
import { Price } from './price';

export function ProductCard({ product }: { product: Product }) {
  return (
    <Link
      href={`/products/${product.slug}`}
      className="group overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-shadow hover:shadow-lg"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-zinc-100">
        <Image
          src={product.imageUrl}
          alt={product.title}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
      <div className="p-4">
        <h3 className="font-medium text-zinc-900">{product.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-zinc-500">
          {product.description}
        </p>
        <Price kopecks={product.price} className="mt-3 block font-semibold" />
      </div>
    </Link>
  );
}
```

Знакомые приёмы из главы 02: `fill` + `sizes` (в гриде картинка занимает
четверть экрана на десктопе — браузер скачает маленький вариант), вся карточка —
`<Link>` на страницу товара (появится в главе 04). Новое: `group` /
`group-hover:scale-105` — лёгкий зум картинки при наведении на карточку,
`line-clamp-2` — обрезка описания до двух строк.

`src/components/product/product-grid.tsx`:

```tsx
import type { Product } from '@/lib/api/types';
import { ProductCard } from './product-card';

export function ProductGrid({ products }: { products: Product[] }) {
  if (products.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
        Ничего не найдено.
      </p>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
```

Пустое состояние обрабатываем сразу — пригодится в каталоге с поиском (глава 06).

`src/components/product/rating-stars.tsx` — понадобится на странице товара
(глава 04), где API отдаёт рейтинг:

```tsx
export function RatingStars({
  average,
  count,
}: {
  average: number;
  count?: number;
}) {
  const rounded = Math.round(average);
  return (
    <span
      className="inline-flex items-center gap-1 text-sm"
      aria-label={`Рейтинг ${average.toFixed(1)} из 5`}
    >
      <span aria-hidden className="tracking-tight text-amber-500">
        {'★'.repeat(rounded)}
        {'☆'.repeat(5 - rounded)}
      </span>
      {count !== undefined && (
        <span className="text-zinc-500">
          {average.toFixed(1)} · {count}
        </span>
      )}
    </span>
  );
}
```

Числовой рейтинг продублирован текстом и `aria-label` — звёзды из юникода
скринридер прочитать не сможет.

## Главная страница целиком

`src/app/page.tsx`:

```tsx
import Link from 'next/link';
import { getCategories } from '@/lib/api/categories';
import { getProducts } from '@/lib/api/products';
import { ProductGrid } from '@/components/product/product-grid';

export default async function HomePage() {
  // Запросы независимы — запускаем параллельно, а не цепочкой await.
  const [categories, newest] = await Promise.all([
    getCategories(),
    getProducts({ limit: 8 }),
  ]);

  return (
    <div className="space-y-12 py-4">
      <section className="py-6">
        <p className="mb-3 text-sm font-semibold tracking-widest text-teal-600 uppercase">
          Учебный магазин
        </p>
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-balance">
          Электроника, на которой мы учим Next.js
        </h1>
        <p className="mt-4 max-w-xl text-lg text-zinc-600">
          Каталог и цены — демо-данные из NestJS API. Всё, что вы видите,
          отрендерено на сервере.
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold tracking-tight">Категории</h2>
        <div className="flex flex-wrap gap-3">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/products?category=${category.slug}`}
              className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm font-medium transition-colors hover:border-teal-600 hover:text-teal-700"
            >
              {category.name}
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-2xl font-bold tracking-tight">Новинки</h2>
          <Link
            href="/products"
            className="text-sm font-medium text-teal-700 hover:underline"
          >
            Весь каталог →
          </Link>
        </div>
        <ProductGrid products={newest.items} />
      </section>
    </div>
  );
}
```

Категории ведут на `/products?category=slug` — каталог научится понимать эти
параметры в главе 06.

## Где граница «клиентского»

Всё, что мы написали в этой главе, — серверные компоненты: ни состояния,
ни обработчиков. Как только понадобится `onClick`, `useState`, `useEffect`
или браузерные API — компонент придётся пометить `'use client'`. Хорошая
интуиция такая: **сервер — по умолчанию, клиент — по необходимости**, и
клиентскую границу проводят как можно ниже по дереву (не страница целиком,
а маленькая интерактивная кнопка). Первое настоящее применение — глава 06.

## Проверка

Запустите API (глава 00), затем:

```bash
npm run dev    # localhost:3000 — категории и 8 новинок из БД
npm run build
```

В выводе сборки маршрут `/` сменил значок: был `○ (Static)`, стал
`ƒ (Dynamic)` — **страница стала динамической**, потому что внутри есть fetch
с `cache: 'no-store'`. Так и задумано (новинки должны быть свежими), но
заметьте этот эффект — он главный герой главы 05.

## Что мы узнали

- RSC выполняются на сервере: `async`-компонент + `await` вместо
  `useEffect`-загрузок; код запросов не попадает в бандл.
- Слой `lib/api` прячет HTTP и кэш-настройки за типизированными функциями.
- Независимые запросы — `Promise.all`, иначе водопад.
- Серверные компоненты компонуются как обычные; цена форматируется в одном
  месте (`Price`), пустые состояния — сразу.
- `no-store` в любом fetch делает весь маршрут динамическим (ƒ в build-выводе).

## Документация

- Server Components: <https://nextjs.org/docs/app/getting-started/server-and-client-components>
- Получение данных: <https://nextjs.org/docs/app/getting-started/fetching-data>
- Параллельные запросы: <https://nextjs.org/docs/app/getting-started/fetching-data#parallel-data-fetching>
