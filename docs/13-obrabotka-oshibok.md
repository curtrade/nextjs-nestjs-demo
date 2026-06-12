# Глава 13. Обработка ошибок

## Цель главы

Научить TechShop падать красиво: своя страница 404, страница «что-то пошло
не так» с кнопкой повтора и последний рубеж на случай поломки самого layout.
Плюс два неочевидных открытия про стриминг, которые мы сделаем по дороге.

## Иерархия error boundaries

App Router строит дерево «обёрток» вокруг каждой страницы. Упрощённо:

```
<RootLayout>                  ← global-error.tsx ловит ошибки ЗДЕСЬ
  <ErrorBoundary>             ← error.tsx ловит ошибки ниже
    <NotFoundBoundary>        ← not-found.tsx рендерится на notFound()
      <Page />
    </NotFoundBoundary>
  </ErrorBoundary>
</RootLayout>
```

- Ошибка в **странице** → ближайший `error.tsx` (layout с шапкой выживает).
- Ошибка в **самом layout** → `global-error.tsx` (заменяет всё, включая
  `<html>`).
- `notFound()` → ближайший `not-found.tsx`.

`error.tsx` можно класть и в подпапки (например, свой для
`/products/[slug]`) — сработает самый близкий к месту ошибки.

## error.tsx

`src/app/error.tsx`:

```tsx
'use client';

import { useEffect } from 'react';

// Error boundary маршрутов: ловит ошибки рендера страниц,
// сохраняя layout (шапка и подвал продолжают работать).
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // В реальном проекте здесь отправка в Sentry/мониторинг.
    console.error(error);
  }, [error]);

  return (
    <div className="py-20 text-center">
      <h1 className="text-3xl font-bold tracking-tight">Что-то пошло не так</h1>
      <p className="mt-3 text-zinc-600">
        Не получилось загрузить данные. Попробуйте ещё раз — обычно помогает.
      </p>
      {error.digest && (
        <p className="mt-2 text-xs text-zinc-400">Код ошибки: {error.digest}</p>
      )}
      <button
        type="button"
        onClick={reset}
        className="mt-8 rounded-full bg-teal-600 px-8 py-3 font-medium text-white transition-colors hover:bg-teal-700"
      >
        Попробовать снова
      </button>
    </div>
  );
}
```

Детали:

- **`'use client'` обязателен** — error boundary это клиентский механизм
  React (компонент должен пережить падение серверного рендера).
- **`error.digest`** — хеш ошибки. В production текст серверных ошибок
  на клиент не передаётся (там могут быть строки подключения, пути,
  SQL) — клиент видит только digest, по которому ошибку ищут в серверных
  логах.
- **`reset()`** перерендеривает сегмент заново. Для нашего сценария
  «API на секунду моргнул» — ровно то, что нужно.

## not-found.tsx

`src/app/not-found.tsx` — дружелюбная замена стандартной чёрно-белой 404:

```tsx
import Link from 'next/link';

// Рендерится на notFound() из любого маршрута и на неизвестных URL.
export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-sm font-semibold tracking-widest text-teal-600 uppercase">
        Ошибка 404
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">
        Такой страницы нет
      </h1>
      <p className="mt-3 text-zinc-600">
        Возможно, товар сняли с продажи или в адресе опечатка.
      </p>
      <Link
        href="/products"
        className="mt-8 inline-block rounded-full bg-teal-600 px-8 py-3 font-medium text-white transition-colors hover:bg-teal-700"
      >
        В каталог
      </Link>
    </div>
  );
}
```

Серверный компонент (интерактив не нужен), обслуживает и `notFound()`
со страницы товара (глава 04), и просто кривые URL.

## global-error.tsx

`src/app/global-error.tsx` — на случай, когда упал сам корневой layout:

```tsx
'use client';

// Последний рубеж: ловит ошибки САМОГО корневого layout. Заменяет его
// целиком, поэтому обязан рендерить <html> и <body>. Tailwind-классов
// здесь может не быть (стили подключал упавший layout) — инлайн-стили.
export default function GlobalError({ error, reset }) {
  return (
    <html lang="ru">
      <body style={{ /* инлайн-стили */ }}>
        <h1>Приложение сломалось</h1>
        <button onClick={() => reset()}>Перезагрузить</button>
      </body>
    </html>
  );
}
```

Заметьте: инлайн-стили вместо Tailwind. CSS подключал погибший layout —
в global-error рассчитывать на него нельзя.

### Шапка не должна умирать вместе с API

У нас Header (живёт в layout) ходит в API за пользователем. Если API лежит,
`getCurrentUser` бросит сетевую ошибку → layout упадёт → пользователь увидит
голый global-error вместо нормальной страницы с ошибкой. Чиним деградацией:

```tsx
export async function Header() {
  // Если API недоступен, шапка деградирует до «гостя», а не роняет
  // весь layout (упавший layout утянул бы приложение в global-error).
  const user = await getCurrentUser().catch(() => null);
  // …
}
```

Правило: **в layout — только деградирующие запросы**. Падать имеет право
страница, у неё для этого есть error.tsx.

## Эксперимент: роняем API

```bash
# остановите API (Ctrl+C или fuser -k 3001/tcp) и откройте каталог
```

В браузере: шапка и подвал на месте, в середине — «Что-то пошло не так»
с кнопкой. Запустите API обратно, нажмите «Попробовать снова» — каталог
оживает без перезагрузки страницы. Это `reset()` в действии.

### Открытие №1: error boundary при стриминге — клиентский

Если посмотреть тот же сценарий curl-ом, ждёт сюрприз: в HTML текста
«Что-то пошло не так» **нет**. Вместо него в конце документа — сериализованная
ошибка:

```
b0:E{"digest":"…","name":"TypeError","message":"fetch failed",…}
```

Наши страницы стримятся (глава 06): к моменту ошибки шапка уже ушла
в браузер. Сервер дописывает ошибку в RSC-payload, а **клиентский** React,
встретив её, рендерит ближайший error.tsx. Curl и боты без JS видят payload,
пользователи — нормальную страницу ошибки.

### Открытие №2: статусы при стриминге

По той же причине поздняя ошибка или `notFound()` не могут изменить
HTTP-статус — он уже отправлен с первым байтом:

```bash
$ curl -s -o /dev/null -w '%{http_code}' localhost:3000/products/no-such
200        # не 404!
$ curl -s localhost:3000/products/no-such | grep -o '<meta name="robots"[^>]*>'
<meta name="robots" content="noindex"/>
```

Next выкручивается метатегом **`noindex`** — поисковики такие страницы
не индексируют, даже со статусом 200. Если по той же причине стрим уже
начался при ошибке — будет 200 с error-payload; если ошибка случилась до
первого флаша — честный 500 (мы видели оба варианта в эксперименте).

## Почему notFound() и redirect() нельзя «ловить»

Обе функции работают через **выброс специального исключения**. Неаккуратный
try/catch вокруг них превращает «перенаправить пользователя» в «проглотить
и сломать»:

```tsx
try {
  const product = await getProduct(slug);
  if (!product) notFound();      // ← бросает NEXT_HTTP_ERROR_FALLBACK
} catch (e) {
  // упс: поймали и notFound тоже — 404 не случится
}
```

Мы всю дорогу делали правильно (catch до notFound, redirect после
try/catch — главы 04 и 10). Если же catch вокруг неизбежен, есть
`unstable_rethrow`:

```tsx
import { unstable_rethrow } from 'next/navigation';

try {
  // …notFound/redirect внутри…
} catch (e) {
  unstable_rethrow(e); // пробрасывает служебные исключения Next дальше
  // здесь обрабатываем только СВОИ ошибки
}
```

## Что мы узнали

- Три рубежа: `error.tsx` (страницы; layout жив), `global-error.tsx`
  (сам layout; свои html/body, инлайн-стили), `not-found.tsx` (notFound()
  и кривые URL).
- `error.digest` вместо текста ошибки в production; `reset()` для повтора.
- Запросы в layout обязаны деградировать (`.catch(() => null)»), падать —
  привилегия страниц.
- При стриминге error boundary рендерится клиентом, а статус всегда 200 —
  Next ставит `noindex` для поздних 404.
- `notFound()`/`redirect()` — исключения: не ловить, или `unstable_rethrow`.

## Документация

- error.tsx: <https://nextjs.org/docs/app/api-reference/file-conventions/error>
- not-found.tsx: <https://nextjs.org/docs/app/api-reference/file-conventions/not-found>
- unstable_rethrow: <https://nextjs.org/docs/app/api-reference/functions/unstable_rethrow>
- Обработка ошибок (гайд): <https://nextjs.org/docs/app/getting-started/error-handling>
