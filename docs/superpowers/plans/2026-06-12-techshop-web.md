# TechShop Web (Next.js) + учебная документация — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline, как План 1). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Фронтенд мини-магазина на Next.js App Router, подключённый к готовому API (`api/`, контракт — в Плане 1), плюс 18 глав пошаговой документации на русском в `docs/`, объясняющих только фронтенд.

**Architecture:** BFF-паттерн: браузер никогда не ходит в NestJS API напрямую — все данные идут через Server Components, Server Actions и (для значка корзины) один Next route handler. JWT и cartId живут в httpOnly-cookies, которые ставят server actions. Кэширование: ISR + теги для каталога, no-store для корзины/кабинета, Suspense-стриминг для отзывов (API отдаёт их с задержкой 800 мс).

**Tech Stack:** Next.js 15/16 (App Router, что поставит create-next-app@latest), React 19, TypeScript, Tailwind CSS v4, ESLint + Prettier, Vitest + React Testing Library, Playwright, Docker (standalone output).

**Отступление от гранулярности writing-plans (осознанное):** главный артефакт проекта — сами главы документации, в которых код объясняется построчно. Дублировать весь код приложения в плане бессмысленно: план фиксирует архитектурные модули полным кодом (api-клиент, actions, auth, modal, контекст корзины), а для UI-компонентов — точные файлы, props и поведение; их полный код пишется в главе при выполнении задачи. Исполнитель плана — эта же сессия.

---

## Зафиксированные решения

- **Версии**: `create-next-app@latest` с флагами TS + Tailwind + ESLint + src-dir + App Router + alias `@/*`. Если установится Next 16 — корневой файл перехвата называется `proxy.ts` (export `proxy`), если 15 — `middleware.ts` (export `middleware`); проверить версию на Task 1 и далее использовать правильное имя (в плане ниже — `proxy.ts`).
- **Env**: только `API_URL` (server-side; локально `http://localhost:3001`, в Docker `http://api:3001`). `NEXT_PUBLIC_*` не нужен — браузер в API не ходит. `.env.local` в gitignore, `.env.example` коммитится.
- **Async API Next 15+**: `params`/`searchParams` типизируются `Promise<...>` и `await`-ятся; `cookies()` — `await cookies()`.
- **Cookies**: `cartId` и `token` — httpOnly, `sameSite: 'lax'`, `path: '/'`; ставятся только в server actions.
- **Кэш**: категории `revalidate: 3600, tags: ['categories']`; список товаров — динамический (searchParams, no-store); карточка товара `revalidate: 300, tags: ['product-<slug>']` + `generateStaticParams`; отзывы no-store + Suspense; корзина/заказы no-store. После мутаций — `revalidateTag`/`revalidatePath`.
- **Цены**: API отдаёт копейки; `formatPrice(kopecks)` → `Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' })` от `kopecks / 100`.
- **Картинки**: `images.remotePatterns` для `picsum.photos` (глава 02 объясняет почему).
- **TDD на фронте**: Vitest + RTL ставятся в Task 1; юнит-тесты пишутся в той задаче, где появляется логика (formatPrice, SearchInput, AddToCartButton, формы), TDD-циклом «тест → код». Главы 14–15 систематизируют тему тестирования, не вводя её с нуля. Это компромисс между учебной последовательностью глав и правилом «всегда TDD».
- **Коммиты**: conventional commits `feat(web): ...` / `docs: ...`, без Co-Authored-By; линт перед каждым коммитом. Одна задача = один коммит (код + глава вместе).

## Структура файлов (целевая)

```
web/
├── .env.example / .env.local
├── next.config.ts              # images.remotePatterns, output: 'standalone' (T16)
├── proxy.ts | middleware.ts    # защита /account (T10)
├── vitest.config.ts, vitest.setup.ts
├── playwright.config.ts        # T15
├── e2e/shop.spec.ts            # T15
└── src/
    ├── app/
    │   ├── layout.tsx              # root: шрифты, Header/Footer, слот @modal
    │   ├── page.tsx                # главная: категории + новинки (ISR)
    │   ├── error.tsx, not-found.tsx, global-error.tsx   # T13
    │   ├── sitemap.ts, robots.ts   # T12
    │   ├── @modal/
    │   │   ├── default.tsx
    │   │   └── (.)products/[slug]/page.tsx   # quick view (T11)
    │   ├── products/
    │   │   ├── page.tsx            # каталог: searchParams (T6)
    │   │   ├── loading.tsx
    │   │   └── [slug]/
    │   │       ├── page.tsx        # товар: ISR + Suspense отзывов
    │   │       └── opengraph-image.tsx   # T12
    │   ├── cart/page.tsx           # корзина (T8-T9)
    │   ├── (auth)/login/page.tsx, (auth)/register/page.tsx   # T10
    │   ├── account/
    │   │   ├── layout.tsx          # T10
    │   │   └── orders/page.tsx, orders/[id]/page.tsx
    │   └── api/cart/route.ts       # BFF-прокси для значка корзины (T7)
    ├── components/
    │   ├── layout/header.tsx, footer.tsx, cart-badge.tsx
    │   ├── product/product-card.tsx, product-grid.tsx, price.tsx,
    │   │   add-to-cart-button.tsx, rating-stars.tsx
    │   ├── catalog/search-input.tsx, filters.tsx, pagination.tsx
    │   ├── cart/cart-items.tsx (optimistic), checkout-button.tsx
    │   ├── reviews/reviews-list.tsx, review-form.tsx
    │   ├── auth/auth-form.tsx
    │   └── ui/modal.tsx, button.tsx, input.tsx, skeleton.tsx
    └── lib/
        ├── api/client.ts, types.ts, products.ts, categories.ts,
        │   reviews.ts, carts.ts, orders.ts, auth.ts
        ├── actions/cart.ts, auth.ts, orders.ts, reviews.ts
        ├── auth/session.ts
        ├── cart-context.tsx
        └── format.ts               # formatPrice + тест
docs/
├── README.md                   # оглавление (T18)
├── 00-obzor-proekta-i-api.md   ... 17-dokerizaciya.md   # главы
```

## Архитектурные модули (полный код — использовать как есть)

### `src/lib/api/client.ts`

```typescript
const API_URL = process.env.API_URL ?? 'http://localhost:3001';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { next?: NextFetchRequestConfig } = {},
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      message?: string | string[];
    } | null;
    const message = Array.isArray(body?.message)
      ? body.message.join('; ')
      : (body?.message ?? res.statusText);
    throw new ApiError(res.status, message);
  }
  return res.json() as Promise<T>;
}
```

### `src/lib/api/types.ts` — зеркало контракта Плана 1

```typescript
export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  description: string;
  price: number; // копейки
  imageUrl: string;
  stock: number;
  categoryId: string;
  createdAt: string;
  category?: Category;
}

export interface ProductDetail extends Product {
  rating: { average: number; count: number };
}

export interface ProductsPage {
  items: Product[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface Review {
  id: string;
  rating: number;
  text: string;
  createdAt: string;
  user: { id: string; name: string };
}

export interface CartItem {
  id: string;
  quantity: number;
  productId: string;
  product: Product;
}

export interface Cart {
  id: string;
  items: CartItem[];
  totalQuantity: number;
  totalPrice: number;
}

export interface OrderItem {
  id: string;
  productId: string;
  title: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  total: number;
  status: string;
  createdAt: string;
  items: OrderItem[];
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}
```

### `src/lib/auth/session.ts`

```typescript
import { cookies } from 'next/headers';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { AuthUser } from '@/lib/api/types';

export async function getToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get('token')?.value;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = await getToken();
  if (!token) return null;
  try {
    return await apiFetch<AuthUser>('/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}
```

### `src/lib/actions/cart.ts` (ядро; optimistic-обвязка — T9)

```typescript
'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { apiFetch } from '@/lib/api/client';
import type { Cart } from '@/lib/api/types';

async function getOrCreateCartId(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get('cartId')?.value;
  if (existing) return existing;
  const cart = await apiFetch<Cart>('/carts', { method: 'POST' });
  cookieStore.set('cartId', cart.id, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return cart.id;
}

export async function addToCart(
  productId: string,
  quantity: number,
): Promise<Cart> {
  const cartId = await getOrCreateCartId();
  const cart = await apiFetch<Cart>(`/carts/${cartId}/items`, {
    method: 'POST',
    body: JSON.stringify({ productId, quantity }),
  });
  revalidatePath('/cart');
  return cart;
}

export async function updateCartItem(
  itemId: string,
  quantity: number,
): Promise<Cart> {
  const cookieStore = await cookies();
  const cartId = cookieStore.get('cartId')?.value;
  if (!cartId) throw new Error('Корзина не найдена');
  const cart = await apiFetch<Cart>(`/carts/${cartId}/items/${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
  revalidatePath('/cart');
  return cart;
}

export async function removeCartItem(itemId: string): Promise<Cart> {
  const cookieStore = await cookies();
  const cartId = cookieStore.get('cartId')?.value;
  if (!cartId) throw new Error('Корзина не найдена');
  const cart = await apiFetch<Cart>(`/carts/${cartId}/items/${itemId}`, {
    method: 'DELETE',
  });
  revalidatePath('/cart');
  return cart;
}
```

### `src/lib/actions/auth.ts`

```typescript
'use server';

import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { AuthResponse } from '@/lib/api/types';

export interface AuthFormState {
  error: string | null;
}

const TOKEN_COOKIE = {
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 7,
};

export async function login(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const auth = await apiFetch<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: formData.get('email'),
        password: formData.get('password'),
      }),
    });
    const cookieStore = await cookies();
    cookieStore.set('token', auth.accessToken, TOKEN_COOKIE);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  redirect('/account/orders'); // redirect — вне try/catch!
}

export async function register(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const auth = await apiFetch<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: formData.get('email'),
        password: formData.get('password'),
        name: formData.get('name'),
      }),
    });
    const cookieStore = await cookies();
    cookieStore.set('token', auth.accessToken, TOKEN_COOKIE);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  redirect('/account/orders');
}

export async function logout(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete('token');
  redirect('/');
}
```

### `proxy.ts` (или `middleware.ts` для Next 15 — тот же код, другой export)

```typescript
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  if (!token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/account/:path*'],
};
```

Важно для главы 10: proxy/middleware проверяет только наличие cookie (оптимистичная защита UX); настоящая проверка — на API, который вернёт 401 на просроченный токен (`getCurrentUser()` → null → redirect в layout).

### `src/lib/cart-context.tsx` (значок корзины, T7)

```typescript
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

`src/app/api/cart/route.ts` — route handler (BFF): читает `cartId` из cookies, дергает `GET /carts/:id`, отдаёт JSON или `null`. Компоненты после server action вызывают `setCount(cart.totalQuantity)` из результата action — без повторного fetch.

### `src/components/ui/modal.tsx` (T11) — закрытие строго `router.back()`

```typescript
'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';

export function Modal({ children }: { children: ReactNode }) {
  const router = useRouter();
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') router.back();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [router]);

  const onOverlayClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === overlayRef.current) router.back();
    },
    [router],
  );

  return (
    <div
      ref={overlayRef}
      onClick={onOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-6 shadow-xl">
        <button
          type="button"
          aria-label="Закрыть"
          onClick={() => router.back()}
          className="absolute right-4 top-4 text-2xl leading-none"
        >
          ×
        </button>
        {children}
      </div>
    </div>
  );
}
```

---

## Задачи

Каждая задача завершается одинаково (далее «**финиш задачи**»): `npm run lint` (+ `npm run test` если есть тесты) в `web/` → написать/дописать главу в `docs/` → `git add web docs && git commit`. Главы пишутся на русском, в формате: цель главы → пошаговая разработка с полными листингами кода и объяснением каждого нового понятия → «Что мы узнали» → ссылки на официальную документацию.

### Task W1: Бутстрап web + инфраструктура + главы 00–01

**Files:** `web/` (create-next-app), `web/.env.example`, `web/.env.local`, `web/vitest.config.ts`, `web/vitest.setup.ts`, `web/src/lib/format.ts` + `format.test.ts`, `web/src/lib/api/client.ts`, `web/src/lib/api/types.ts`, `docs/00-obzor-proekta-i-api.md`, `docs/01-sozdanie-proekta.md`

- [ ] Сгенерировать проект из корня репозитория:

```bash
npx create-next-app@latest web --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --no-turbopack 2>&1 | tail -5
```

(если флаг `--no-turbopack` не поддерживается текущей версией — принять дефолт; зафиксировать установленную версию Next: `cat web/package.json | grep '"next"'` — от неё зависит proxy/middleware в T10)

- [ ] Добавить Prettier: `npm i -D prettier eslint-config-prettier`, файл `.prettierrc.json` `{ "singleQuote": true, "semi": true }`, скрипт `"format": "prettier --write \"src/**/*.{ts,tsx}\" \"e2e/**/*.ts\""`, подключить `eslint-config-prettier` последним в eslint-конфиг.
- [ ] `web/.env.example`: `API_URL=http://localhost:3001`; `cp web/.env.example web/.env.local`; корневой `.gitignore` уже игнорирует `.env*`? — он игнорирует только `.env`: добавить строку `.env.local`.
- [ ] Vitest + RTL: `npm i -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom`, `vitest.config.ts` (plugins: react, environment jsdom, setupFiles vitest.setup.ts, include `src/**/*.test.{ts,tsx}`), `vitest.setup.ts` (`import '@testing-library/jest-dom/vitest'`), скрипт `"test": "vitest run"`.
- [ ] TDD: тест `src/lib/format.test.ts` — `formatPrice(8_990_000)` → строка, содержащая `89` и `900` и `₽` (учесть неразрывные пробелы Intl: проверять через `replace(/ | /g, ' ')`); прогнать FAIL → реализовать `format.ts` → PASS:

```typescript
export function formatPrice(kopecks: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(kopecks / 100);
}
```

- [ ] Создать `src/lib/api/client.ts` и `src/lib/api/types.ts` (код выше).
- [ ] Проверка: `npm run dev` стартует на :3000 (curl 200), `npm run build` зелёный.
- [ ] **Глава 00** (`docs/00-obzor-proekta-i-api.md`): что строим (скриншот-карта разделов магазина), архитектура (Next BFF ↔ NestJS API), как запустить API (docker compose / локально, сидинг, демо-логин), полная таблица эндпоинтов из Плана 1 с формами ответов, договорённость о копейках.
- [ ] **Глава 01**: create-next-app и каждый его флаг; структура проекта (src/app, public, конфиги); что такое App Router в двух словах; настройка Prettier и зачем; настройка Vitest и первый TDD-цикл с formatPrice; env-переменные (`API_URL`, почему без `NEXT_PUBLIC_`).
- [ ] Финиш задачи: commit `feat(web): bootstrap Next.js app with testing infra + docs 00-01`.

### Task W2: App Router основы — layout, шрифты, навигация, изображения + глава 02

**Files:** `src/app/layout.tsx`, `src/app/page.tsx` (заглушка), `src/components/layout/header.tsx`, `footer.tsx`, `next.config.ts`, `docs/02-app-router-osnovy.md`

- [ ] `layout.tsx`: `next/font` (Inter с кириллицей: `Inter({ subsets: ['latin', 'cyrillic'] })`), `<html lang="ru">`, Header/Footer, метадата-заготовка `{ title: { template: '%s — TechShop', default: 'TechShop' } }`. Слот `@modal` появится в T11 — пока обычный layout.
- [ ] Header (server component): логотип-Link, навигация (Каталог, Корзина, Войти — пока статичные Link).
- [ ] `next.config.ts`: `images.remotePatterns: [{ protocol: 'https', hostname: 'picsum.photos' }]`.
- [ ] Временная главная: hero-блок + `next/image` с картинкой picsum (демонстрация, что без remotePatterns падает — для главы).
- [ ] **Глава 02**: layout vs page; вложенные layout; `next/link` и клиентская навигация; `next/font` (зачем, subsets, переменные CSS); `next/image` (оптимизация, remotePatterns, sizes, fill); Tailwind-минимум для читателя.
- [ ] Финиш: `feat(web): root layout, navigation, fonts and image config + docs 02`.

### Task W3: Server Components и данные — главная страница + глава 03

**Files:** `src/lib/api/categories.ts`, `src/lib/api/products.ts`, `src/components/product/product-card.tsx`, `product-grid.tsx`, `price.tsx`, `rating-stars.tsx`, `src/app/page.tsx`, `docs/03-server-components-i-dannye.md`

- [ ] `lib/api/categories.ts`:

```typescript
import { apiFetch } from './client';
import type { Category } from './types';

export function getCategories(): Promise<Category[]> {
  return apiFetch<Category[]>('/categories', {
    next: { revalidate: 3600, tags: ['categories'] },
  });
}
```

- [ ] `lib/api/products.ts`: `getProducts(params: { search?; category?; sort?; page?; limit? })` — собирает `URLSearchParams`, для списка `cache: 'no-store'`; `getProduct(slug)` — `next: { revalidate: 300, tags: ['product-' + slug] }`, 404 от API пробрасывается как ApiError (обработка — T4).
- [ ] Главная (`src/app/page.tsx`, async server component): **параллельно** `Promise.all([getCategories(), getProducts({ limit: 8 })])` (правило async-parallel); секции «Категории» (Link на /products?category=) и «Новинки» (ProductGrid).
- [ ] ProductCard: `next/image` (fill + sizes), title, Price, RatingStars (если есть), Link на `/products/[slug]`.
- [ ] **Глава 03**: что такое RSC и почему fetch прямо в компоненте это нормально; слой `lib/api` и типы как контракт; waterfall vs `Promise.all`; композиция server-компонентов; где граница «клиентского».
- [ ] Финиш: `feat(web): home page with categories and new products + docs 03`.

### Task W4: Динамические маршруты — страница товара + глава 04

**Files:** `src/app/products/[slug]/page.tsx`, `src/lib/api/products.ts` (+`getProductSlugs`), `docs/04-dinamicheskie-marshruty.md`

- [ ] `page.tsx`: `params: Promise<{ slug: string }>` → `await params`; `getProduct(slug)`; при `ApiError.status === 404` → `notFound()`; разметка: галерея (Image priority), title, рейтинг, цена, описание, категория-хлебная крошка, кнопка «В корзину» (заглушка до T8).
- [ ] `generateStaticParams`: `getProducts({ limit: 48 })` → массив `{ slug }`; `export const dynamicParams = true`.
- [ ] Проверить: `npm run build` показывает ● (SSG) для /products/[slug] с 24 путями.
- [ ] **Глава 04**: динамические сегменты; Promise-params (главное изменение Next 15); generateStaticParams и SSG/ISR на билде; dynamicParams; notFound().
- [ ] Финиш: `feat(web): product detail page with SSG + docs 04`.

### Task W5: Кэширование — модель целиком + глава 05

**Files:** правки fetch-опций в `lib/api/*`, `docs/05-keshirovanie.md`

- [ ] Ревизия всех fetch: каталог no-store (динамика по searchParams), товар revalidate 300 + тег, категории 3600 + тег; добавить комментарии «почему» в код.
- [ ] Демонстрация для главы: изменить цену товара в БД (sqlite3/Prisma Studio или PATCH руками) и показать, что страница отдаёт старую цену до истечения revalidate; объяснить `revalidateTag`.
- [ ] **Глава 05**: четыре слоя кэша Next (Request Memoization, Data Cache, Full Route Cache, Router Cache) — на пальцах и на примерах нашего магазина; `revalidate` vs `no-store` vs теги; когда страница становится динамической (cookies/searchParams); таблица «эндпоинт → стратегия» для всего приложения.
- [ ] Финиш: `feat(web): explicit caching strategy + docs 05`.

### Task W6: searchParams, фильтры и стриминг + глава 06

**Files:** `src/app/products/page.tsx`, `loading.tsx`, `src/components/catalog/search-input.tsx`, `filters.tsx`, `pagination.tsx`, `src/components/reviews/reviews-list.tsx`, правка `products/[slug]/page.tsx` (Suspense отзывов), `src/lib/api/reviews.ts`, тест `search-input.test.tsx`, `docs/06-search-params-i-striming.md`

- [ ] Каталог `/products`: `searchParams: Promise<{ search?; category?; sort?; page? }>` → await; `getProducts(...)` + `getCategories()` параллельно; грид + панель фильтров + пагинация.
- [ ] SearchInput (client): локальный state, debounce 300 мс, `router.replace('/products?' + params)` с сохранением остальных параметров, `useSearchParams` (обернуть страницу-потребителя в Suspense не нужно — компонент внутри page; но в главе объяснить CSR bailout). TDD: тест на debounce (fake timers) до реализации.
- [ ] Filters (client): select категории и сортировки → router.replace, сброс page.
- [ ] Pagination (server): Link-и с собранными searchParams.
- [ ] `loading.tsx` для /products: скелетон-грид.
- [ ] Отзывы на странице товара: `lib/api/reviews.ts` `getReviews(slug)` no-store; `ReviewsList` — async server component; на странице товара: `<Suspense fallback={<ReviewsSkeleton/>}>` — благодаря 800 мс задержке API стриминг виден глазами (страница приходит сразу, отзывы достримливаются).
- [ ] **Глава 06**: searchParams как состояние в URL; client-фильтры поверх server-данных; debounce; loading.tsx = Suspense маршрута; ручной Suspense и стриминг (показать на Network/«медленных» отзывах); CSR bailout useSearchParams.
- [ ] Финиш: `feat(web): catalog with filters, search, pagination, streaming reviews + docs 06`.

### Task W7: Client Components, контекст и route handler — значок корзины + глава 07

**Files:** `src/lib/cart-context.tsx` (код выше), `src/app/api/cart/route.ts`, `src/components/layout/cart-badge.tsx`, правки `layout.tsx`/`header.tsx`, `docs/07-client-components.md`

- [ ] Route handler `src/app/api/cart/route.ts`:

```typescript
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { Cart } from '@/lib/api/types';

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
    if (e instanceof ApiError && e.status === 404)
      return NextResponse.json(null);
    throw e;
  }
}
```

- [ ] CartProvider в root layout (оборачивает children — провайдер client, дети остаются server: объяснить в главе паттерн «client-обёртка с children»); CartBadge (client, useCart) в Header.
- [ ] **Глава 07**: 'use client' и граница сериализации; почему layout остался серверным (children-паттерн); когда клиенту нужны данные → route handlers (BFF); контекст в App Router; почему НЕ положили корзину в layout через cookies() (вся страница стала бы динамической — связка с главой 05).
- [ ] Финиш: `feat(web): cart badge with context and BFF route handler + docs 07`.

### Task W8: Server Actions и формы — корзина + глава 08

**Files:** `src/lib/actions/cart.ts` (код выше), `src/lib/api/carts.ts` (getCart для страницы), `src/components/product/add-to-cart-button.tsx`, `src/app/cart/page.tsx`, `src/components/cart/cart-items.tsx` (без optimistic), тест `add-to-cart-button.test.tsx`, `docs/08-server-actions-i-formy.md`

- [ ] AddToCartButton (client): количество ±, кнопка; `useTransition` → `addToCart(productId, qty)` → `setCount(cart.totalQuantity)` из useCart; состояния pending/успех. TDD: тест с моком action (vi.mock модуля actions).
- [ ] Страница /cart (server, no-store): читает cookie cartId → getCart; пустое состояние; список CartItems (qty input + удалить — пока обычные вызовы actions с useTransition), итого.
- [ ] **Глава 08**: что такое Server Action ('use server', сериализация, POST под капотом); вызов из event handler vs `<form action>`; useTransition и pending; revalidatePath; безопасность (action = публичный эндпоинт, проверки на сервере).
- [ ] Финиш: `feat(web): cart page and add-to-cart server actions + docs 08`.

### Task W9: Optimistic UI + глава 09

**Files:** `src/components/cart/cart-items.tsx` (переработка), `docs/09-optimistic-ui.md`

- [ ] CartItems: `useOptimistic` поверх items (изменение qty и удаление применяются мгновенно, сервер догоняет; при ошибке — откат и сообщение); `useTransition` для связи action↔optimistic; итоги пересчитываются от optimistic-состояния; badge обновляется из ответа action.
- [ ] **Глава 09**: проблема «UI ждёт сервер»; useOptimistic шаг за шагом (reducer, почему внутри transition); связь с useActionState (когда что выбирать); откат при ошибке; границы применимости.
- [ ] Финиш: `feat(web): optimistic cart updates + docs 09`.

### Task W10: Аутентификация и кабинет + глава 10

**Files:** `src/lib/actions/auth.ts` (код выше), `src/lib/auth/session.ts` (код выше), `proxy.ts`|`middleware.ts` (код выше), `src/components/auth/auth-form.tsx`, `src/app/(auth)/login/page.tsx`, `(auth)/register/page.tsx`, `src/lib/actions/orders.ts`, `src/lib/api/orders.ts`, `src/components/cart/checkout-button.tsx`, `src/app/account/layout.tsx`, `account/orders/page.tsx`, `account/orders/[id]/page.tsx`, `src/lib/actions/reviews.ts`, `src/components/reviews/review-form.tsx`, правки header (Войти/имя+Выйти), тест `auth-form.test.tsx`, `docs/10-autentifikaciya.md`

- [ ] AuthForm (client): `useActionState(login, { error: null })`, поля по mode ('login'|'register'), вывод ошибки, pending через `useFormStatus` в SubmitButton. TDD: тест рендера ошибки.
- [ ] Страницы (auth)/login и /register: route group `(auth)` с узким layout; ссылки друг на друга; `searchParams.from` → передать в action через hidden input и redirect туда (только в login).
- [ ] Header: `getCurrentUser()` (в Suspense — header в layout сделает динамику только при наличии cookie? Нет: cookies() в layout = динамика всегда. Решение для главы: оставить layout серверным, читать user в header — да, всё приложение станет динамическим; зафиксировать это в главе 10 явно и показать `npm run build` ДО (статика) и ПОСЛЕ (ƒ) — это лучший живой урок про cookies → dynamic. Альтернатива с PPR — упомянуть как экспериментальную).
- [ ] `actions/orders.ts` `checkout()`: token + cartId из cookies → `POST /orders` c Authorization → удалить cookie cartId → `redirect('/account/orders/' + order.id)`; если 401 — `redirect('/login?from=/cart')`.
- [ ] CheckoutButton на /cart (форма с action).
- [ ] /account/orders: `getOrders(token)` no-store, список с формат-датой `Intl.DateTimeFormat('ru-RU')`; /account/orders/[id]: детали+items; account/layout.tsx: проверка `getCurrentUser()`, иначе redirect('/login') (вторая линия после proxy).
- [ ] `actions/reviews.ts` `addReview(slug, prev, formData)` (useActionState-сигнатура): токен из cookie; 401 → `{ error: 'Войдите, чтобы оставить отзыв' }`; успех → `revalidateTag('product-' + slug)` + `revalidatePath('/products/' + slug)`, вернуть `{ error: null }`; ReviewForm (client): рейтинг 1–5 radio + textarea; если `getCurrentUser()` null — страница товара показывает ссылку «Войдите» вместо формы.
- [ ] **Глава 10**: модель «JWT в httpOnly cookie через BFF» и почему не localStorage; server actions логина/регистрации; redirect внутри action (и почему вне try/catch); proxy/middleware (и переименование в Next 16!) как UX-защита vs настоящая проверка на API; route group (auth); приватный кабинет; цена `cookies()` — приложение становится динамическим (показ build-вывода до/после).
- [ ] Финиш: `feat(web): auth, account orders, checkout and reviews + docs 10`.

### Task W11: Parallel/Intercepting routes — quick view + глава 11

**Files:** `src/app/layout.tsx` (слот modal), `src/app/@modal/default.tsx`, `src/app/@modal/(.)products/[slug]/page.tsx`, `src/components/ui/modal.tsx` (код выше), `src/components/product/quick-view.tsx`, `docs/11-modalnye-okna.md`

- [ ] layout: `{ children, modal }: { children: ReactNode; modal: ReactNode }` → рендерить `{modal}` после children.
- [ ] `@modal/default.tsx` → `return null` (критично: без него 404 на любом hard refresh).
- [ ] `(.)products/[slug]/page.tsx`: await params → getProduct → `<Modal><QuickView product={...}/></Modal>`; QuickView — компактная карточка (image, цена, описание-сниппет, AddToCartButton, Link «Подробнее» на полную страницу — обычный href, прим.: из модалки переход по Link на тот же URL не перерендерит full page — объяснить в главе ограничение и дать паттерн `router.refresh` или полный `<a>`).
- [ ] Проверить три сценария: клик из каталога → модалка; прямой URL/refresh → полная страница; Esc/overlay/× → router.back().
- [ ] **Глава 11**: parallel routes и слоты; default.tsx; матчеры (.)/(..)/(...); почему закрытие — только router.back(); soft vs hard navigation.
- [ ] Финиш: `feat(web): product quick view modal via intercepting route + docs 11`.

### Task W12: Metadata, OG и SEO + глава 12

**Files:** `src/app/products/[slug]/page.tsx` (generateMetadata), `src/app/products/[slug]/opengraph-image.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`, `docs/12-metadata-i-seo.md`

- [ ] `generateMetadata` товара: await params → getProduct (попадёт в request memoization — дёшево) → title, description, openGraph{title, description, images}.
- [ ] `opengraph-image.tsx`: `ImageResponse` из `next/og` — карточка с названием и ценой (1200×630).
- [ ] `sitemap.ts`: главная + /products + все товары (getProducts limit 48); `robots.ts`: allow всё, sitemap URL; `metadataBase` в root layout.
- [ ] **Глава 12**: статическая vs generateMetadata; дедупликация fetch (memoization!); template в title; next/og; файловые конвенции (sitemap, robots, favicon); просмотр OG-карточек.
- [ ] Финиш: `feat(web): metadata, og images, sitemap + docs 12`.

### Task W13: Обработка ошибок + глава 13

**Files:** `src/app/error.tsx`, `global-error.tsx`, `not-found.tsx`, `src/app/products/[slug]/error.tsx` (опц.), правки `lib/api/products.ts` (ApiError 404 → notFound в page), `docs/13-obrabotka-oshibok.md`

- [ ] `error.tsx` ('use client'): сообщение + `reset()`; `not-found.tsx`: дружелюбная 404 со ссылкой в каталог; `global-error.tsx` (с html/body).
- [ ] Показ в главе: уронить API (docker compose stop api) → error.tsx; несуществующий slug → not-found.
- [ ] **Глава 13**: иерархия error boundaries в App Router; error vs global-error; notFound() и not-found.tsx; почему redirect/notFound нельзя ловить в try/catch (unstable_rethrow); UX деградации, когда бэкенд лёг.
- [ ] Финиш: `feat(web): error and not-found boundaries + docs 13`.

### Task W14: Тестирование компонентов — систематизация + глава 14

**Files:** дополнительные тесты `src/components/**` (pagination.test.tsx, cart-items.test.tsx, price.test.tsx), `docs/14-testirovanie-komponentov.md`

- [ ] Дописать тесты: Pagination (ссылки с правильными query), CartItems (optimistic: мок actions, мгновенное обновление qty), Price (formatPrice интеграция).
- [ ] **Глава 14**: пирамида тестов фронтенда; Vitest конфиг (jsdom, setup); RTL-философия (поведение, роли, не классы); user-event; мок server actions (vi.mock); что НЕ тестируем юнитами (async server components → e2e); запуск и watch.
- [ ] Финиш: `test(web): component test suite + docs 14`.

### Task W15: E2E Playwright + глава 15

**Files:** `web/playwright.config.ts`, `web/e2e/shop.spec.ts`, скрипт `"test:e2e"`, `docs/15-e2e-playwright.md`

- [ ] `npm i -D @playwright/test && npx playwright install chromium --with-deps` (если системные deps недоступны — без --with-deps, зафиксировать).
- [ ] Конфиг: baseURL `http://localhost:3000`, `webServer: [{ command: 'npm run dev', port: 3000, reuseExistingServer: true }]`; API должен быть запущен заранее (README-заметка) — для предсказуемости теста перед прогоном пересидить БД (`npx prisma db seed` в api).
- [ ] Сценарий `shop.spec.ts`: открыть каталог → поиск «AeroBook» → открыть товар → добавить в корзину (badge=1) → корзина → register уникальным email (`e2e+${Date.now()}@test.dev`) → checkout → страница заказа содержит «AeroBook 14»; второй тест: quick view модалка (клик из каталога → role=dialog → Esc закрывает).
- [ ] **Глава 15**: зачем e2e; Playwright конфиг и webServer; локаторы по ролям; трюки со стримингом (await expect(...).toBeVisible с таймаутом покрывает 800 мс отзывов); запуск в CI (упоминание).
- [ ] Финиш: `test(web): playwright e2e shop flow + docs 15`.

### Task W16: Production-сборка + глава 16

**Files:** `web/next.config.ts` (`output: 'standalone'`), `docs/16-production-sborka.md`

- [ ] `output: 'standalone'`; `npm run build` — разобрать вывод (○ ● ƒ legend) и зафиксировать в главе скриншотом-листингом; `node .next/standalone/server.js` локальная проверка (с копией static/public — шаги в главе).
- [ ] **Глава 16**: что делает next build; статус каждого маршрута нашего приложения и почему; standalone output (что входит); env на рантайме vs билдтайме (`API_URL` читается на рантайме — это норм для server-кода); чек-лист перед продом.
- [ ] Финиш: `feat(web): standalone production build + docs 16`.

### Task W17: Докеризация web + глава 17

**Files:** `web/Dockerfile`, `web/.dockerignore`, правки `docker-compose.yml` и `docker-compose.prod.yml` (сервис web), `docs/17-dokerizaciya.md`

- [ ] `web/Dockerfile` multi-stage: deps (npm ci) → dev (CMD npm run dev) → build (`API_URL` не нужен на билде каталога? НУЖЕН: SSG страниц товара дергает API на билде! → build-стадия принимает `ARG API_URL` и в compose prod собирается с `network: host` ИЛИ прагматично: в Docker-сборке пропускаем SSG — `API_URL` указывает на api-сервис, но на момент build он недоступен... Решение, фиксируем: в prod-образе строим с `API_URL=http://api:3001`, а `docker compose -f docker-compose.prod.yml build web` выполнять ПОСЛЕ `up api` с подключением builder'а к сети невозможно стандартно → УПРОЩЕНИЕ: для Docker-prod выключаем SSG товаров через env `NEXT_BUILD_SKIP_SSG=1` — в `generateStaticParams` вернуть `[]` если переменная стоит (две строки, честно объяснить в главе trade-off; локальный `npm run build` продолжает демонстрировать SSG) → production (standalone: copy .next/standalone, .next/static, public; non-root; PORT 3000).
- [ ] compose dev: сервис web (target dev, bind mount `./web:/app`, анонимные `/app/node_modules` и `/app/.next`, `API_URL=http://api:3001`, порт 3000, depends_on api).
- [ ] compose prod: web target production, `API_URL=http://api:3001`, restart always.
- [ ] Проверка: `docker compose up --build` → localhost:3000 каталог работает; prod-вариант аналогично.
- [ ] **Глава 17**: два base URL (браузер ходит на localhost:3000 к Next, Next внутри сети ходит на http://api:3001 — схема); multi-stage и standalone; анонимные volumes против root-артефактов (урок из Плана 1!); SSG в Docker-сборке и trade-off; healthcheck.
- [ ] Финиш: `feat: dockerize web, full compose environment + docs 17`.

### Task W18: Финал — сквозная проверка, оглавление, README

**Files:** `docs/README.md`, корневой `README.md`, фиксы по результатам проверки

- [ ] Полный прогон: `npm run lint && npm run test && npm run build` (web), `npm run test:e2e` (web, с поднятым API), `npm run lint && npm run test:e2e` (api), `docker compose up --build` smoke оба сервиса.
- [ ] `docs/README.md`: оглавление 00–17 со ссылками и однострочными описаниями; «как читать» (каждая глава = коммит в истории).
- [ ] Корневой README: добавить web-разделы (быстрый старт двух сервисов, скрипты, ссылка на docs/README.md).
- [ ] Финиш: `docs: tutorial index and final README`.

---

## Self-Review

1. **Покрытие брейншторма**: все 18 глав (00–17) разнесены по задачам W1–W17 + индекс в W18; все четыре обязательные продвинутые темы пользователя покрыты: кэширование/ISR (W4, W5), parallel/intercepting (W11), optimistic UI (W9), тестирование (W1, W6, W8, W10, W14, W15).
2. **Контракт API**: типы `lib/api/types.ts` зеркалят таблицу Плана 1 (price копейки, ProductsPage{items,total,page,limit,pages}, Cart{totalQuantity,totalPrice}, формат ошибок Nest).
3. **Консистентность кода плана**: useCart().setCount используется в AddToCartButton (W8) и определён в cart-context (W7); checkout удаляет cartId-cookie — CartProvider после redirect на новой странице получит null и обнулит badge (исправление: checkout дополнительно не нужен setCount — после redirect провайдер монтируется заново на полной навигации? redirect из action = client-side navigation, провайдер НЕ перемонтируется → в CheckoutButton после успеха вызвать setCount(0)? Невозможно — redirect бросает. Решение: страница /account/orders/[id] не трогает badge; принять малую неточность бейджа до следующего fetch ИЛИ в orders/[id] вмонтировать client-компонент `<ResetCartBadge/>` (useEffect→setCount(0)) — выбрано второе, добавить в W10).
4. **Известные риски**: версия Next (15 vs 16) — proxy/middleware и поведение turbopack; SSG-в-Docker трюк через generateStaticParams; system deps для Playwright. Все имеют записанные фолбэки.

## После этого плана

Проект завершён: API + Web + 18 глав. Опционально: глава про деплой (Vercel), PPR, тёмная тема.


