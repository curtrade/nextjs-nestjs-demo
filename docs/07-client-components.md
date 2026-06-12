# Глава 07. Client Components, контекст и route handler: значок корзины

## Цель главы

Живой счётчик товаров на ссылке «Корзина» в шапке. По дороге — три инструмента,
которых нам не хватало: React-контекст в App Router, паттерн «клиентская
обёртка с серверными children» и route handler как личный API-эндпоинт
фронтенда (BFF).

## Задача и ограничения

Значок должен: знать количество товаров при загрузке любой страницы; мгновенно
обновляться, когда товар добавили в корзину (глава 08); не превращать всё
приложение в клиентское.

Сложность в том, что `cartId` лежит в **httpOnly-cookie** — JavaScript
в браузере её не видит (защита от XSS, глава 00). Прочитать корзину может
только сервер.

### Почему не cookies() прямо в layout

Самое прямолинейное решение: layout читает `cookies()`, дергает API и передаёт
количество в Header. Но вспомним главу 05: **`cookies()` делает маршрут
динамическим**, а layout оборачивает *все* страницы — одним махом всё
приложение стало бы server-rendered on demand, и любая страница ждала бы
запрос корзины к API. Ради циферки в шапке — слишком дорого.

Решение из трёх частей: клиентский контекст (хранит число), route handler
(отдаёт корзину браузеру), бейдж (рисует).

## Часть 1. Route handler: личный эндпоинт фронтенда

Файл `route.ts` в `app/` — это HTTP-эндпоинт без страницы. Экспортируете
функцию с именем метода (`GET`, `POST`…) — Next вызывает её на запрос.

`src/app/api/cart/route.ts`:

```ts
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { Cart } from '@/lib/api/types';

// BFF-прокси для клиентских компонентов: браузер не знает ни адрес
// NestJS API, ни cartId (он в httpOnly-cookie) — спрашивает у нас.
export async function GET() {
  const cookieStore = await cookies();
  const cartId = cookieStore.get('cartId')?.value;
  if (!cartId) return NextResponse.json(null);
  try {
    const cart = await apiFetch<Cart>(`/carts/${cartId}`, {
      cache: 'no-store',
    });
    return NextResponse.json(cart);
  } catch (e) {
    // Корзина могла исчезнуть (оформлен заказ, чистка БД) — это не ошибка.
    if (e instanceof ApiError && e.status === 404)
      return NextResponse.json(null);
    throw e;
  }
}
```

Это и есть **BFF-прокси**: браузер делает `fetch('/api/cart')` на наш же домен;
handler на сервере достаёт `cartId` из httpOnly-cookie (запрос браузера
автоматически принёс её), ходит в NestJS и возвращает JSON. Внутренний API
и содержимое cookie остаются невидимыми для браузерного кода.

Договорённость об ответах: `null` — «корзины нет», и это нормальный сценарий
(новый посетитель, корзина удалена после заказа). 404 от NestJS превращаем
в тот же `null`, а не в ошибку.

Проверить можно curl-ом:

```bash
$ curl localhost:3000/api/cart                  # без cookie
null
$ curl -H "Cookie: cartId=<настоящий-id>" localhost:3000/api/cart
{"id":"…","items":[…],"totalQuantity":2,"totalPrice":17980000}
```

Когда route handler, а когда server action? Ориентир: **читает клиент → route
handler; мутирует пользователь → server action** (глава 08). Не делайте route
handler-ы для серверных компонентов — они и так умеют `apiFetch` напрямую.

## Часть 2. Контекст: одно число на всё приложение

Количество товаров нужно шапке на каждой странице, а менять его будут разные
компоненты (кнопка «В корзину», страница корзины). Классическая задача для
React-контекста. `src/lib/cart-context.tsx`:

```tsx
'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

interface CartContextValue {
  count: number;
  setCount: (count: number) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);

  // При первой загрузке узнаём количество у BFF-эндпоинта /api/cart.
  // Дальше значение обновляют server actions через setCount (глава 08).
  useEffect(() => {
    let cancelled = false;
    fetch('/api/cart')
      .then((res) => (res.ok ? res.json() : null))
      .then((cart: { totalQuantity: number } | null) => {
        if (!cancelled && cart) setCount(cart.totalQuantity);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <CartContext.Provider value={{ count, setCount }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart вне CartProvider');
  return ctx;
}
```

Разбор:

- Контекст — клиентский механизм, поэтому `'use client'` обязателен. На сервере
  у каждого запроса свой мир, «общее состояние» там не живёт.
- `useEffect` с фетчем — первая загрузка значения после монтирования. Флаг
  `cancelled` страхует от ситуации «компонент уже размонтирован, а ответ
  доехал» (React Strict Mode в dev монтирует компоненты дважды — без флага
  легко словить сюрпризы).
- `useCart` бросает понятную ошибку, если компонент забыли обернуть
  провайдером, — лучше упасть сразу и громко.
- Хелпер-хук + провайдер в одном файле — обычная практика для контекстов.

## Часть 3. Паттерн «клиентская обёртка с серверными children»

Подключаем провайдер в корневой layout:

```tsx
import { CartProvider } from '@/lib/cart-context';

// внутри RootLayout:
<body className="flex min-h-full flex-col">
  {/* Клиентский провайдер с серверными children: layout, Header
      и страницы остаются server components (паттерн из главы 07). */}
  <CartProvider>
    <Header />
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      {children}
    </main>
    <Footer />
  </CartProvider>
</body>
```

Стоп. `CartProvider` — клиентский компонент, мы обернули им всё приложение.
Всё стало клиентским?

**Нет.** Правило границы такое: клиентским становится то, что клиентский
компонент **импортирует**, а не то, что он принимает как `children`.
`CartProvider` не импортирует ни Header, ни страницы — он получает их готовыми
(уже отрендеренными на сервере) в проп `children` и просто размещает в своей
разметке. Layout остался серверным, страницы тоже.

Это главный паттерн совместной жизни провайдеров и RSC. Провайдеры тем,
контекстов, аналитики оборачивают приложение именно так.

## Часть 4. Бейдж

`src/components/layout/cart-badge.tsx` — крошечный клиентский остров:

```tsx
'use client';

import { useCart } from '@/lib/cart-context';

export function CartBadge() {
  const { count } = useCart();
  if (count === 0) return null;
  return (
    <span
      aria-label={`товаров: ${count}`}
      className="absolute -top-2 -right-3.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-teal-600 px-1 text-[11px] leading-none font-semibold text-white"
    >
      {count}
    </span>
  );
}
```

И в `header.tsx` ссылка «Корзина» становится относительным контейнером:

```tsx
<Link
  href="/cart"
  className="relative transition-colors hover:text-zinc-900"
>
  Корзина
  <CartBadge />
</Link>
```

Header **остался серверным** — он импортирует клиентский `CartBadge`, и только
эта точка дерева гидрируется на клиенте. JS-бандл вырос на размер бейджа,
а не на размер шапки.

Цикл данных замкнулся:

```
страница загрузилась → CartProvider: fetch('/api/cart') → route handler:
cookie cartId → NestJS GET /carts/:id → totalQuantity → setCount → бейдж
```

С главы 08 появится второй, быстрый путь: server action вернёт обновлённую
корзину, и компонент вызовет `setCount(cart.totalQuantity)` без повторного
fetch.

## Проверка

```bash
npm run dev
# страницы работают, бейджа нет (корзина пуста) — это норма до главы 08
curl localhost:3000/api/cart        # → null
npm run build                       # в таблице появился ƒ /api/cart
```

## Что мы узнали

- `cookies()` в layout сделал бы динамическим всё приложение — счётчик корзины
  решаем клиентским контекстом + route handler.
- Route handler (`route.ts`) — HTTP-эндпоинт без страницы; наш `/api/cart` —
  BFF-прокси, прячущий и адрес API, и httpOnly-cookie.
- Контекст в App Router — обычный React-контекст в `'use client'`-файле
  с хуком-хелпером.
- Паттерн «клиентская обёртка с children»: провайдер не делает клиентским то,
  что получает через `children`, — только то, что импортирует.
- Клиентские острова держим маленькими: гидрируется бейдж, а не шапка.

## Документация

- Route Handlers: <https://nextjs.org/docs/app/api-reference/file-conventions/route>
- BFF в Next.js: <https://nextjs.org/docs/app/guides/backend-for-frontend>
- Композиция server/client: <https://nextjs.org/docs/app/getting-started/server-and-client-components>
- React Context: <https://react.dev/learn/passing-data-deeply-with-context>
