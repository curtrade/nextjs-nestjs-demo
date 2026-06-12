# Глава 01. Создание проекта

## Цель главы

Сгенерировать Next.js-приложение, подключить Prettier и Vitest, пройти первый
TDD-цикл на функции `formatPrice` и заложить фундамент работы с API: типы контракта
и универсальный `apiFetch`. В конце — рабочий `npm run dev` и зелёный `npm run build`.

## Шаг 1. create-next-app

Из корня репозитория:

```bash
npx create-next-app@latest web --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
```

Каждый флаг — осознанное решение:

| Флаг | Что даёт |
|---|---|
| `--typescript` | проект на TypeScript: `tsconfig.json`, типы у каждого файла |
| `--tailwind` | Tailwind CSS v4 (через PostCSS-плагин) и `globals.css` |
| `--eslint` | ESLint 9 с конфигом `eslint-config-next` (flat config) |
| `--app` | App Router — современный роутер Next.js, его и изучаем |
| `--src-dir` | код в `src/`, а не в корне: конфиги отдельно от кода |
| `--import-alias "@/*"` | импорты вида `@/lib/format` вместо `../../lib/format` |
| `--use-npm` | менеджер пакетов — npm (без вопросов в интерактиве) |

Нам установился **Next.js 16.2.9**. Две вещи, которые важно знать про 16-ю версию
с самого начала:

1. **Turbopack — сборщик по умолчанию** и для `next dev`, и для `next build`
   (флаг `--turbopack` больше не нужен).
2. Файл перехвата запросов называется **`proxy.ts`**, а не `middleware.ts`
   (переименован в Next 16). Встретимся с ним в главе 10.

Структура свежего проекта:

```
web/
├── next.config.ts        # конфигурация Next.js
├── tsconfig.json         # TypeScript; здесь же alias "@/*" → "./src/*"
├── eslint.config.mjs     # ESLint flat config
├── postcss.config.mjs    # подключение Tailwind v4
├── public/               # статика, отдаётся как есть от корня сайта
└── src/
    └── app/              # App Router: каждая папка — сегмент URL
        ├── layout.tsx    # корневой layout — общая обёртка всех страниц
        ├── page.tsx      # страница «/»
        ├── globals.css   # глобальные стили + Tailwind
        └── favicon.ico
```

App Router в двух словах: **папки внутри `src/app` задают URL-сегменты**, файл
`page.tsx` делает сегмент страницей, `layout.tsx` оборачивает всё, что глубже.
Подробно — в главе 02.

## Шаг 2. Prettier

ESLint ловит ошибки, Prettier приводит код к единому стилю — они дополняют друг
друга. Ставим Prettier и «глушитель» конфликтов:

```bash
npm i -D prettier eslint-config-prettier
```

`web/.prettierrc.json` — минимум настроек, остальное дефолты:

```json
{
  "singleQuote": true,
  "semi": true
}
```

В `eslint.config.mjs` подключаем `eslint-config-prettier` **последним** — он
отключает все стилистические правила ESLint, которые спорили бы с Prettier:

```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Отключает стилистические правила, конфликтующие с Prettier.
  // Должен подключаться последним.
  prettier,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
```

И скрипт в `package.json`:

```json
"format": "prettier --write \"src/**/*.{ts,tsx}\" \"*.{ts,mjs,json}\""
```

Правило на весь учебник: **перед каждым коммитом — `npm run lint` и зелёные тесты**.

## Шаг 3. Переменные окружения

Фронтенду нужна ровно одна настройка — адрес API. Создаём `web/.env.example`
(коммитится, служит шаблоном):

```bash
API_URL=http://localhost:3001
```

И копируем его в рабочий файл (в git не попадает):

```bash
cp web/.env.example web/.env.local
```

Next.js автоматически читает `.env.local` и кладёт значения в `process.env` —
**на сервере**. Заметьте: переменная называется `API_URL`, без префикса
`NEXT_PUBLIC_`. Префикс нужен только тем переменным, которые должны попасть
в браузерный бандл. Наш браузер в API не ходит (BFF, глава 00), поэтому адрес
API — серверный секрет, и так безопаснее: снаружи вообще не видно, где живёт бэкенд.

## Шаг 4. Vitest + React Testing Library

Тесты подключаем в первый же день — дальше каждая порция логики будет начинаться
с теста (TDD). Ставим:

```bash
npm i -D vitest @vitejs/plugin-react jsdom @testing-library/react \
  @testing-library/dom @testing-library/user-event @testing-library/jest-dom \
  vite-tsconfig-paths
```

Кто есть кто: `vitest` — раннер; `jsdom` — эмуляция DOM в Node;
`@testing-library/react` + `user-event` — рендер компонентов и «человеческие»
взаимодействия; `jest-dom` — матчеры вида `toBeInTheDocument()`;
`vite-tsconfig-paths` — чтобы Vitest понимал alias `@/*` из tsconfig;
`@vitejs/plugin-react` — JSX в тестах.

`web/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
```

`web/vitest.setup.ts` — выполняется перед каждым тест-файлом и регистрирует
матчеры jest-dom:

```ts
import '@testing-library/jest-dom/vitest';
```

Скрипты:

```json
"test": "vitest run",
"test:watch": "vitest"
```

Тесты кладём рядом с кодом (`format.ts` + `format.test.ts` в одной папке) —
так видно, что покрыто, а что нет.

## Шаг 5. Первый TDD-цикл: formatPrice

API отдаёт цены в копейках (глава 00). Нужна функция «копейки → строка с рублями».
По TDD сначала пишем тест — `src/lib/format.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { formatPrice } from './format';

// Intl вставляет неразрывные пробелы (U+00A0, U+202F) —
// нормализуем их в обычные, чтобы тест не зависел от версии ICU.
function normalize(value: string): string {
  return value.replace(/[  ]/g, ' ');
}

describe('formatPrice', () => {
  it('форматирует копейки в рубли с символом ₽', () => {
    const result = normalize(formatPrice(8_990_000));
    expect(result).toContain('89 900');
    expect(result).toContain('₽');
  });

  it('округляет до целых рублей без копеек', () => {
    const result = normalize(formatPrice(129_950));
    // 129 950 копеек = 1 299,50 ₽ → округление до 1 300 ₽
    expect(result).toContain('1 300');
    expect(result).not.toContain(',');
  });

  it('форматирует ноль', () => {
    expect(normalize(formatPrice(0))).toContain('0');
  });
});
```

Тонкость, на которой спотыкаются: `Intl.NumberFormat` разделяет тысячи **неразрывными
пробелами** (в новых версиях ICU — узким U+202F), а не обычными. Если сравнивать строку
с `'89 900 ₽'` «в лоб», тест может падать на другой машине. Поэтому в тесте пробельные
символы нормализуются.

Запускаем — **красная фаза**:

```
$ npm run test
 Test Files  1 failed (1)
 # Failed to resolve import "./format" — модуля ещё нет
```

Теперь реализация — `src/lib/format.ts`:

```ts
// API хранит цены в копейках (integer), чтобы избежать ошибок
// округления float. Перевод в рубли происходит только на отображении.
export function formatPrice(kopecks: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(kopecks / 100);
}
```

`Intl.NumberFormat` — встроенный в JS (и Node, и браузер) форматтер: сам ставит
разделители тысяч, символ валюты и порядок по правилам локали `ru-RU`.
`maximumFractionDigits: 0` отрезает копейки на витрине.

**Зелёная фаза**:

```
$ npm run test
 Test Files  1 passed (1)
      Tests  3 passed (3)
```

Рефакторить здесь нечего — цикл «красный → зелёный → рефакторинг» завершён.

## Шаг 6. Типы контракта и apiFetch

Все будущие страницы будут разговаривать с API через один модуль. Сначала — типы,
зеркало таблицы из главы 00, файл `src/lib/api/types.ts`:

```ts
// Типы зеркалят контракт NestJS API (см. docs/00-obzor-proekta-i-api.md).
// Цены везде — в копейках.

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

Эти интерфейсы — **контракт**: если API поменяет форму ответа, TypeScript подсветит
все места фронта, которые это сломает.

Теперь клиент — `src/lib/api/client.ts`:

```ts
// Базовый URL NestJS API. Переменная читается на сервере (Node.js),
// в браузер не попадает — браузер ходит только в Next.js (BFF-паттерн).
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

Разбор:

- **`apiFetch<T>`** — дженерик: вызов `apiFetch<Category[]>('/categories')` сразу
  типизирует результат, без `as` на каждом месте использования.
- **`init: RequestInit & { next?: NextFetchRequestConfig }`** — вторым аргументом
  принимаем всё, что умеет обычный `fetch`, плюс поле `next` — это расширение
  Next.js для управления кэшем (`revalidate`, `tags`). Глобальный тип
  `NextFetchRequestConfig` объявляет сам Next. Кэширование — тема главы 05.
- **`ApiError`** — своя ошибка со `status`: код вызова сможет отличить 404
  (показать «не найдено») от 401 (отправить на логин). NestJS кладёт текст
  в `message` строкой или массивом (от валидации) — склеиваем массив в строку.
- `res.json().catch(() => null)` — на случай пустого или не-JSON тела ошибки.

Заметьте: модуль не знает ничего про конкретные эндпоинты. Функции
`getProducts`, `getCategories` и т.д. появятся в соседних файлах по мере надобности.

## Шаг 7. Проверка

```bash
npm run lint     # без ошибок
npm run test     # 3 passed
npm run dev      # http://localhost:3000 → 200, стартовая страница Next
npm run build    # ✓ Compiled successfully, маршруты ○ / и ○ /_not-found
```

Одна придирка из вывода `next build`: Next видит несколько `package-lock.json`
выше по дереву каталогов и предупреждает, что мог неверно угадать корень проекта.
Лечится явной настройкой в `next.config.ts`:

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // В дереве каталогов есть и другие package-lock.json —
  // явно указываем Turbopack, что корень проекта здесь.
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
```

## Что мы узнали

- Каждый флаг `create-next-app` и базовую структуру проекта на App Router.
- Next 16: Turbopack по умолчанию, `middleware.ts` переименован в `proxy.ts`.
- Prettier дополняет ESLint; `eslint-config-prettier` подключается последним.
- `API_URL` без `NEXT_PUBLIC_` — серверная переменная, в бандл не попадает.
- Полный TDD-цикл: красный тест → реализация → зелёный; нюанс неразрывных
  пробелов `Intl.NumberFormat`.
- `apiFetch<T>` — один типизированный вход в API с нормальными ошибками;
  типы `lib/api/types.ts` — живой контракт с бэкендом.

## Документация

- create-next-app: <https://nextjs.org/docs/app/api-reference/cli/create-next-app>
- Vitest с Next.js: <https://nextjs.org/docs/app/guides/testing/vitest>
- Переменные окружения: <https://nextjs.org/docs/app/guides/environment-variables>
- Intl.NumberFormat: <https://developer.mozilla.org/ru/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat>
- Prettier + ESLint: <https://prettier.io/docs/integrating-with-linters>
