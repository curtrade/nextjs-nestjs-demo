# Глава 02. Основы App Router: layout, навигация, шрифты, изображения

## Цель главы

Превратить заготовку create-next-app в каркас магазина: корневой layout с шапкой
и подвалом, фирменный шрифт с кириллицей, клиентская навигация через `next/link`
и оптимизированные изображения через `next/image`.

## Layout vs Page

Два главных файла App Router:

- **`page.tsx`** — содержимое конкретного URL. Папка с `page.tsx` становится
  страницей: `src/app/page.tsx` → `/`, `src/app/cart/page.tsx` → `/cart`.
- **`layout.tsx`** — обёртка вокруг страниц сегмента и всего, что глубже.
  Корневой layout оборачивает вообще всё приложение и обязан содержать
  `<html>` и `<body>`.

Ключевое отличие от «обычного» React: **при переходе между страницами layout
не перемонтируется**. Шапка не мигает, состояние в ней (позже — значок корзины)
не сбрасывается; меняется только содержимое `page.tsx`. Layout-ы можно вкладывать:
в главе 10 у раздела `/account` появится собственный layout с проверкой входа,
работающий *внутри* корневого.

Наш корневой `src/app/layout.tsx` целиком:

```tsx
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin', 'cyrillic'],
});

export const metadata: Metadata = {
  title: {
    template: '%s — TechShop',
    default: 'TechShop',
  },
  description:
    'TechShop — учебный магазин электроники на Next.js App Router и NestJS.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
```

Разбор:

- **`children`** — сюда Next подставит активную страницу (или вложенный layout).
- **`metadata.title.template`** — заготовка для заголовков вкладки: страница объявит
  `title: 'Каталог'`, а в браузере будет «Каталог — TechShop». `default` — для
  страниц без собственного title. Подробно о метаданных — глава 12.
- `flex min-h-full flex-col` + `flex-1` у `<main>` — прижимают подвал к низу даже
  на коротких страницах.
- Компоненты `Header`/`Footer` лежат в `src/components/` — вне `app/`, потому что
  они не являются маршрутами. В `app/` — только файлы-конвенции роутера.

## next/font: шрифт без вспышек и без запросов к Google

Классическое подключение Google Fonts (`<link href="https://fonts.googleapis.com…">`)
тянет CSS и шрифт со стороннего домена на каждом визите: медленно, скачет вёрстка
(FOUT), и IP посетителей уходит Google. `next/font` решает всё разом: **шрифт
скачивается один раз при сборке**, кладётся в наши же статические файлы
и self-host-ится, а под него автоматически подбирается системный fallback
с теми же метриками — текст не «прыгает» при загрузке.

```tsx
const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin', 'cyrillic'],
});
```

- **`subsets`** — какие алфавиты включить в файл шрифта. По умолчанию кириллицы
  нет! Забыть `'cyrillic'` — классическая ошибка: русский текст молча отрисуется
  fallback-шрифтом.
- **`variable`** — вместо готового `className` шрифт отдаёт CSS-переменную
  `--font-inter`. Мы вешаем её на `<html>` и подключаем к Tailwind в
  `globals.css`:

```css
@import 'tailwindcss';

@theme inline {
  --font-sans: var(--font-inter);
}

body {
  background-color: var(--color-zinc-50);
  color: var(--color-zinc-900);
  font-family: var(--font-sans), system-ui, sans-serif;
}
```

`@theme` — механизм Tailwind v4: токены темы задаются прямо в CSS (в v3 для этого
был `tailwind.config.js`). Строка `--font-sans: var(--font-inter)` означает
«утилита `font-sans` — это теперь Inter».

## Header и Footer: серверные компоненты с next/link

`src/components/layout/header.tsx`:

```tsx
import Link from 'next/link';

const NAV_LINKS = [
  { href: '/products', label: 'Каталог' },
  { href: '/cart', label: 'Корзина' },
  { href: '/login', label: 'Войти' },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
        <Link href="/" className="text-lg font-bold tracking-tight">
          Tech<span className="text-teal-600">Shop</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm font-medium text-zinc-600">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-zinc-900"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
```

Чем `<Link>` отличается от `<a>`:

1. **Клиентская навигация.** Переход не перезагружает страницу: Next подгружает
   только новый контент и подменяет его на месте. Layout (и его состояние) живут.
2. **Префетчинг.** Ссылки, попавшие во viewport, Next подгружает заранее —
   клик ощущается мгновенным.

Ссылки пока ведут на несуществующие страницы — Next покажет встроенную 404.
Это нормально: маршруты появятся в следующих главах, а свою страницу 404 мы
сделаем в главе 13.

Header — **серверный компонент** (в App Router все компоненты серверные, пока
не сказано иначе): никакого JS для него в браузер не уезжает, это просто HTML.
Слово `'use client'` впервые понадобится нам только в главе 06.

`src/components/layout/footer.tsx` — без новых концепций:

```tsx
export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-white">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-zinc-500">
        <p>TechShop — учебный проект: Next.js App Router + NestJS</p>
        <p>Товары и цены вымышленные</p>
      </div>
    </footer>
  );
}
```

## next/image: оптимизация и remotePatterns

Временная главная (`src/app/page.tsx`) — hero-блок с картинкой:

```tsx
import Image from 'next/image';
import Link from 'next/link';

export default function HomePage() {
  return (
    <section className="grid items-center gap-10 py-10 md:grid-cols-2">
      <div>
        <p className="mb-3 text-sm font-semibold tracking-widest text-teal-600 uppercase">
          Учебный магазин
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-balance">
          Электроника, на которой мы учим Next.js
        </h1>
        <p className="mt-4 text-lg text-zinc-600">
          Каталог, корзина и заказы появятся в следующих главах. Пока здесь
          проверяем layout, шрифты и оптимизацию изображений.
        </p>
        <Link
          href="/products"
          className="mt-8 inline-block rounded-full bg-teal-600 px-6 py-3 font-medium text-white transition-colors hover:bg-teal-700"
        >
          В каталог
        </Link>
      </div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
        <Image
          src="https://picsum.photos/seed/techshop-hero/1200/900"
          alt="Витрина TechShop"
          fill
          priority
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover"
        />
      </div>
    </section>
  );
}
```

Что делает `next/image` вместо простого `<img>`:

- **пережимает** картинку на сервере в современный формат (WebP/AVIF) и
  **ресайзит** под реальную ширину экрана — мобильный не качает 1200px;
- **лениво грузит** изображения за пределами экрана (а `priority` отключает
  это для LCP-картинки — герой выше сгиба должен грузиться сразу);
- **резервирует место** — страница не дёргается, когда картинка доехала.

Атрибуты:

- **`fill`** — картинка растягивается на родителя; родителю обязательны
  `position: relative` (класс `relative`) и заданные размеры (у нас —
  `aspect-[4/3]`). Альтернатива — явные `width`/`height`.
- **`sizes`** — подсказка браузеру, какую долю экрана займёт картинка:
  «до 768px — весь экран, дальше — половина». По ней Next генерирует `srcset`.

### remotePatterns: белый список внешних хостов

Запустите dev-сервер без настройки — и вместо картинки будет ошибка:

```
Invalid src prop (https://picsum.photos/…) on `next/image`,
hostname "picsum.photos" is not configured under images in your `next.config.ts`
```

Так и задумано: оптимизатор — это наш сервер, который скачивает и пережимает
произвольный URL. Без белого списка кто угодно мог бы гонять через него чужие
картинки (и наш CPU). Разрешаем ровно один хост — `next.config.ts`:

```ts
import { setDefaultResultOrder } from 'node:dns';
import type { NextConfig } from 'next';

// На машинах со сломанной IPv6-маршрутизацией серверные fetch внешних
// ресурсов (Google Fonts, picsum.photos) зависают: DNS отдаёт AAAA-записи
// первыми. Возвращаем порядок «сначала IPv4», как было до Node 17.
setDefaultResultOrder('ipv4first');

const nextConfig: NextConfig = {
  // В дереве каталогов есть и другие package-lock.json —
  // явно указываем Turbopack, что корень проекта здесь.
  turbopack: {
    root: __dirname,
  },
  // next/image оптимизирует только разрешённые внешние хосты —
  // иначе ошибка «hostname is not configured under images».
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'picsum.photos' }],
  },
};

export default nextConfig;
```

### Отступление: загадка зависших картинок (реальный дебаг)

На машине автора картинка всё равно не появилась: оптимизатор отвечал
`504 Gateway Timeout`, в логе — `upstream image response timed out`. При этом
`curl https://picsum.photos/...` отдавал `302` мгновенно, а вот редирект на
`fastly.picsum.photos` висел. Диагноз: DNS возвращает IPv6-адреса первыми,
а IPv6-маршрутизация в сети сломана. Браузеры в такой ситуации незаметно
откатываются на IPv4 («happy eyeballs»), а Node-процесс — нет: и оптимизатор
изображений, и загрузчик Google Fonts честно ждали таймаута на мёртвом IPv6.
Отсюда же — разовая ошибка `Failed to download Geist` при самой первой сборке.

Лекарство — вернуть Node порядок «сначала IPv4» одной строкой в начале
`next.config.ts` (он выполняется при старте сервера): `setDefaultResultOrder('ipv4first')`.
На здоровых сетях строка безвредна. Мораль: если серверные fetch-и зависают,
а curl/браузер работают — проверьте IPv6.

## Tailwind-минимум для чтения учебника

Tailwind — утилитарные классы прямо в разметке. Чтобы читать листинги, хватит
шпаргалки:

| Класс | CSS |
|---|---|
| `flex items-center justify-between` | флекс-контейнер, выравнивание по центру/краям |
| `grid md:grid-cols-2 gap-10` | грид; с брейкпоинта `md` (768px) — две колонки |
| `mx-auto max-w-6xl px-4` | центрированная колонка ≤72rem с отступами |
| `text-sm font-medium text-zinc-600` | размер, насыщенность, цвет текста |
| `border-b border-zinc-200` | нижняя граница цветом zinc-200 |
| `rounded-2xl` / `rounded-full` | скругление углов / «таблетка» |
| `hover:bg-teal-700 transition-colors` | смена цвета по наведению с анимацией |
| `sticky top-0 z-40 backdrop-blur` | липкая шапка с блюром подложки |

Палитра проекта: нейтральный `zinc` + акцентный `teal` — они будут во всех
следующих главах.

## Проверка

```bash
npm run lint && npm run test   # чисто, 3 passed
npm run dev                    # localhost:3000 — hero с картинкой, шапка, подвал
npm run build                  # ✓, маршруты ○ / и ○ /_not-found — статика
```

## Что мы узнали

- `layout.tsx` оборачивает страницы и **не перемонтируется** при навигации;
  корневой layout держит `<html>`/`<body>`, шапку и подвал.
- `metadata.title.template` собирает заголовки вкладок по шаблону.
- `next/font` self-host-ит шрифт на сборке; для русского текста обязателен
  subset `'cyrillic'`; `variable` соединяет шрифт с Tailwind через CSS-переменную.
- `<Link>` — клиентская навигация с префетчингом, страница не перезагружается.
- `next/image` ресайзит, конвертирует и лениво грузит картинки; `fill` + `sizes`
  для резиновых блоков; `priority` для LCP; внешние хосты — только из
  `images.remotePatterns`.
- Если серверные fetch-и зависают, а браузер работает — виновата может быть
  IPv6-маршрутизация (`setDefaultResultOrder('ipv4first')`).

## Документация

- Layouts и Pages: <https://nextjs.org/docs/app/getting-started/layouts-and-pages>
- next/font: <https://nextjs.org/docs/app/api-reference/components/font>
- next/link: <https://nextjs.org/docs/app/api-reference/components/link>
- next/image: <https://nextjs.org/docs/app/api-reference/components/image>
- Tailwind CSS v4: <https://tailwindcss.com/docs>
