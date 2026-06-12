# Глава 04. Динамические маршруты: страница товара и SSG

## Цель главы

Сделать страницу `/products/<slug>` для каждого из 24 товаров: один файл-шаблон,
данные по slug из URL, статическая генерация страниц на сборке (SSG + ISR)
и честная 404 для несуществующих товаров.

## Динамические сегменты

Квадратные скобки в имени папки делают сегмент URL параметром:

```
src/app/products/[slug]/page.tsx   →   /products/aerobook-14
                                       /products/nova-x-pro
                                       /products/что-угодно
```

Значение приходит в компонент через проп `params`.

## params — это Promise (главное изменение Next 15+)

До Next 15 `params` был обычным объектом. Теперь — **Promise**, который нужно
`await`-ить, а тип записывается как `Promise<{ slug: string }>`:

```tsx
export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  // …
}
```

Так Next позволяет начинать рендер до того, как готовы все динамические данные
запроса. То же самое относится к `searchParams` (глава 06) и `cookies()`
(глава 07). Если забыть `await` — TypeScript не даст обратиться к `slug`.

## Страница товара целиком

`src/app/products/[slug]/page.tsx`:

```tsx
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError } from '@/lib/api/client';
import { getProduct, getProducts } from '@/lib/api/products';
import type { ProductDetail } from '@/lib/api/types';
import { Price } from '@/components/product/price';
import { RatingStars } from '@/components/product/rating-stars';

// Сегменты, не попавшие в generateStaticParams,
// рендерятся по требованию (и кэшируются), а не дают 404.
export const dynamicParams = true;

export async function generateStaticParams() {
  // На сборке узнаём у API список товаров и пререндерим их страницы.
  const { items } = await getProducts({ limit: 48 });
  return items.map((product) => ({ slug: product.slug }));
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let product: ProductDetail;
  try {
    product = await getProduct(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }

  return (
    <article className="py-4">
      <nav className="mb-6 text-sm text-zinc-500">
        <Link href="/products" className="hover:text-zinc-900">
          Каталог
        </Link>
        {product.category && (
          <>
            {' / '}
            <Link
              href={`/products?category=${product.category.slug}`}
              className="hover:text-zinc-900"
            >
              {product.category.name}
            </Link>
          </>
        )}
        {' / '}
        <span className="text-zinc-900">{product.title}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-zinc-100">
          <Image
            src={product.imageUrl}
            alt={product.title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
        </div>

        <div>
          <h1 className="text-3xl font-bold tracking-tight">{product.title}</h1>
          {product.rating.count > 0 && (
            <div className="mt-2">
              <RatingStars
                average={product.rating.average}
                count={product.rating.count}
              />
            </div>
          )}
          <Price
            kopecks={product.price}
            className="mt-4 block text-3xl font-bold"
          />
          <p className="mt-2 text-sm text-zinc-500">
            {product.stock > 0
              ? `В наличии: ${product.stock} шт.`
              : 'Нет в наличии'}
          </p>
          <p className="mt-6 max-w-prose leading-relaxed text-zinc-700">
            {product.description}
          </p>
          {/* Заглушка: настоящая кнопка с server action появится в главе 08 */}
          <button
            type="button"
            disabled
            className="mt-8 cursor-not-allowed rounded-full bg-zinc-300 px-8 py-3 font-medium text-white"
            title="Корзина появится в главе 08"
          >
            В корзину
          </button>
        </div>
      </div>
    </article>
  );
}
```

Здесь работают компоненты из главы 03 (`Price`, `RatingStars`), картинка —
с `priority` (это LCP-элемент страницы), хлебная крошка ведёт в каталог
с фильтром по категории (заработает в главе 06).

## generateStaticParams: SSG для динамического маршрута

Без подсказок Next не знает, какие slug существуют, и рендерил бы каждую
страницу на лету. `generateStaticParams` отдаёт список параметров, и **на
сборке** Next пререндерит страницу для каждого:

```tsx
export async function generateStaticParams() {
  const { items } = await getProducts({ limit: 48 });
  return items.map((product) => ({ slug: product.slug }));
}
```

Запустим `npm run build` (API должен работать — сборка ходит в него за списком):

```
Route (app)                     Revalidate  Expire
┌ ƒ /
├ ○ /_not-found
└ ● /products/[slug]                    5m      1y
  ├ /products/portable-16-oled          5m      1y
  ├ /products/widescreen-34             5m      1y
  ├ /products/gamesync-24-240           5m      1y
  └ [+21 more paths]

●  (SSG)  prerendered as static HTML (uses generateStaticParams)
```

Все 24 товара превратились в готовый HTML. Колонка `Revalidate: 5m` — это наш
`revalidate: 300` из `getProduct` (глава 03): статика не вечная, раз в 5 минут
страница перегенерируется в фоне при заходе посетителя. Это и есть **ISR**
(Incremental Static Regeneration) — подробности в главе 05.

## dynamicParams: что с товаром, которого нет в списке

```tsx
export const dynamicParams = true; // значение по умолчанию, пишем для ясности
```

- `true` — slug вне пререндеренного списка рендерится **по требованию** и
  кэшируется. Новый товар, добавленный в БД после сборки, просто заработает.
- `false` — всё, чего нет в `generateStaticParams`, сразу 404 (для строго
  конечных списков: страны, тарифы).

## notFound(): честная 404

API отвечает 404 → `apiFetch` бросает `ApiError` со статусом → мы превращаем
его в `notFound()`:

```tsx
try {
  product = await getProduct(slug);
} catch (e) {
  if (e instanceof ApiError && e.status === 404) notFound();
  throw e;
}
```

Две детали:

1. `notFound()` **бросает специальное исключение** — код после него не
   выполняется, а Next рендерит ближайший `not-found.tsx` (свой сделаем
   в главе 13) и отдаёт настоящий HTTP 404.
2. Прочие ошибки (`throw e`) пробрасываем дальше — упавший API не должен
   маскироваться под «товар не найден»; его поймает error boundary (глава 13).

Проверка: `curl -I localhost:3000/products/no-such-product` → `HTTP/1.1 404`.

## Что мы узнали

- `[slug]` в имени папки — динамический сегмент; значение приходит в `params`.
- В Next 15+ `params` — это `Promise`, его обязательно `await`-ят.
- `generateStaticParams` включает SSG: 24 страницы товаров готовы на сборке,
  `revalidate` делает их ISR (5 минут).
- `dynamicParams = true` — неизвестные slug рендерятся по требованию.
- 404 от API → `notFound()`; остальные ошибки пробрасываем — это разные случаи.

## Документация

- Динамические сегменты: <https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes>
- generateStaticParams: <https://nextjs.org/docs/app/api-reference/functions/generate-static-params>
- notFound: <https://nextjs.org/docs/app/api-reference/functions/not-found>
