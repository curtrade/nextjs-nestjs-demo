# Глава 11. Модальные окна: parallel и intercepting routes

## Цель главы

Quick view: клик по товару в каталоге открывает **модалку** с краткой
карточкой — мгновенно, не уводя со страницы. При этом URL меняется на
`/products/<slug>`, его можно скопировать, и по прямому заходу откроется
полная страница товара. Два механизма App Router: **parallel routes** (слоты)
и **intercepting routes** (перехват навигации).

## Зачем такие сложности

Наивная модалка на `useState` имеет три беды: URL не меняется (не пошарить
ссылку), кнопка «назад» закрывает не модалку, а уводит со страницы, и
для прямого захода нужен отдельный экран. Паттерн Next решает всё разом:
модалка — это **маршрут**, просто отрендеренный поверх текущей страницы.

## Parallel routes: слот @modal

Папка с `@` — именованный слот. Layout получает его содержимое отдельным
пропсом и рендерит **параллельно** основному `children`:

```
src/app/
├── @modal/
│   ├── default.tsx                      # «слот пуст»
│   └── (.)products/[slug]/page.tsx      # перехват → модалка
├── layout.tsx                           # принимает { children, modal }
└── …
```

`src/app/layout.tsx`:

```tsx
export default function RootLayout({
  children,
  modal,
}: Readonly<{
  children: React.ReactNode;
  modal: React.ReactNode; // parallel-слот @modal (глава 11)
}>) {
  return (
    /* … */
    <CartProvider>
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {children}
      </main>
      <Footer />
      {/* Слот рендерится ПАРАЛЛЕЛЬНО children: на обычных страницах
          здесь null (default.tsx), при перехвате — модалка. Внутри
          CartProvider, т.к. в QuickView есть AddToCartButton. */}
      {modal}
    </CartProvider>
    /* … */
  );
}
```

Сегмент `@modal` не попадает в URL — это не маршрут, а второй «канал»
рендеринга.

### default.tsx — обязательный

```tsx
// default.tsx — что рендерит слот @modal, когда ему нечего перехватывать
// (обычная страница, hard refresh). Без этого файла — 404 на каждом
// прямом заходе: Next не знал бы, чем заполнить слот.
export default function ModalDefault() {
  return null;
}
```

Это самые частые грабли parallel routes: всё работает при клиентской
навигации, а любой F5 внезапно отдаёт 404 — потому что Next не может
восстановить состояние слота и ищет `default.tsx`.

## Intercepting routes: (.)products

Папка `(.)products/[slug]` внутри `@modal` означает: «когда пользователь
**клиентской навигацией** идёт на `/products/<slug>` — не уходи со страницы,
а отрендери меня в слот». Матчеры отсчитываются от сегмента слота:

| Матчер | Перехватывает |
|---|---|
| `(.)` | тот же уровень |
| `(..)` | уровень выше |
| `(..)(..)` | два уровня выше |
| `(...)` | от корня app |

`src/app/@modal/(.)products/[slug]/page.tsx`:

```tsx
import { notFound } from 'next/navigation';
import { ApiError } from '@/lib/api/client';
import { getProduct } from '@/lib/api/products';
import type { ProductDetail } from '@/lib/api/types';
import { QuickView } from '@/components/product/quick-view';
import { Modal } from '@/components/ui/modal';

// (.)products/[slug] перехватывает клиентскую навигацию на /products/[slug]
// и рендерит модалку ПОВЕРХ текущей страницы. Прямой заход или F5 по тому же
// URL отдаёт обычную полную страницу товара.
export default async function ProductQuickViewModal({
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
    <Modal>
      <QuickView product={product} />
    </Modal>
  );
}
```

Это обычный async server component: тот же `getProduct` (и тот же Data Cache
с тегом — данные не запрашиваются повторно, если страница товара недавно
рендерилась).

Логика «когда что» целиком за Next:

- **Soft navigation** (клик по `<Link>` из каталога): URL меняется на
  `/products/<slug>`, но страница каталога остаётся в `children`, а в слот
  рендерится перехватчик — модалка поверх каталога.
- **Hard navigation** (прямой заход, F5, ссылка из письма): перехват не
  работает, рендерится настоящий `products/[slug]/page.tsx`, слот берёт
  `default.tsx` (null).

## Модалка: закрытие — только router.back()

`src/components/ui/modal.tsx`:

```tsx
'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';

// Модалка intercepting-маршрута. Закрытие — строго router.back():
// модалка живёт на URL товара, и только «назад» возвращает на каталог
// с сохранённым состоянием (скролл, фильтры).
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
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-6 shadow-xl">
        <button
          type="button"
          aria-label="Закрыть"
          onClick={() => router.back()}
          className="absolute top-4 right-4 text-2xl leading-none text-zinc-400 transition-colors hover:text-zinc-900"
        >
          ×
        </button>
        {children}
      </div>
    </div>
  );
}
```

Все три способа закрытия (Esc, клик по подложке, крестик) делают одно —
`router.back()`. Почему не `router.push('/products')`? Потому что модалка —
это запись в истории браузера: «назад» возвращает ровно туда, откуда пришли
(каталог со скроллом и фильтрами, или главную). Push сломал бы историю:
«назад» из каталога снова открыло бы модалку. Деталь подложки: закрываем
только если клик пришёлся в сам оверлей (`e.target === overlayRef.current`),
а не всплыл из содержимого.

## QuickView и ограничение «Подробнее»

`src/components/product/quick-view.tsx` — компактная карточка: картинка,
рейтинг, цена, сниппет описания (`line-clamp-3`) и наш `AddToCartButton` из
главы 08 — он работает в модалке без единого изменения (контекст корзины
доступен, т.к. слот внутри `CartProvider`).

Одна неочевидность — ссылка «Подробнее о товаре»:

```tsx
{/* Обычный <a>, не <Link>: мы УЖЕ на URL товара (модалка его
    перехватила) — soft-навигация на тот же адрес ничего не сделает.
    Полная перезагрузка честно открывает полную страницу. */}
<a href={`/products/${product.slug}`} className="…">
  Подробнее о товаре →
</a>
```

URL в адресной строке уже `/products/<slug>` — `<Link>` на тот же адрес
для роутера no-op, модалка осталась бы висеть. Жёсткая навигация `<a>`
перезагружает страницу → перехват не срабатывает → полная карточка товара.
Альтернативный паттерн — `router.refresh()` после push — сложнее и
выигрыша здесь не даёт.

## Проверка

В сборке появился новый маршрут:

```
├ ƒ /(.)products/[slug]
```

Три сценария руками (`npm run dev`):

1. Каталог → клик по товару → модалка поверх каталога, URL сменился.
2. Тот же URL в новой вкладке (или F5 в модалке) → полная страница товара.
3. Esc / клик мимо / × → модалка закрылась, вы снова в каталоге на том же
   месте (скролл сохранён — каталог не перерендеривался).

## Что мы узнали

- Parallel routes: `@slot` — второй канал рендеринга, проп слота в layout;
  `default.tsx` обязателен (иначе 404 на hard refresh).
- Intercepting routes: `(.)сегмент` перехватывает только **клиентскую**
  навигацию; прямой заход получает настоящую страницу.
- Модалка-маршрут закрывается `router.back()` — она запись в истории.
- Из модалки на «свой же» URL — только жёсткой навигацией (`<a>`).
- Серверные компоненты, кэш и контекст корзины работают в модалке как везде.

## Документация

- Parallel Routes: <https://nextjs.org/docs/app/api-reference/file-conventions/parallel-routes>
- Intercepting Routes: <https://nextjs.org/docs/app/api-reference/file-conventions/intercepting-routes>
- default.tsx: <https://nextjs.org/docs/app/api-reference/file-conventions/default>
