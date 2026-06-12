# Глава 12. Metadata, OG-изображения и SEO

## Цель главы

Сделать TechShop «видимым» снаружи: правильные `<title>` и description для
каждого товара, генерируемые OG-карточки для мессенджеров и соцсетей,
`sitemap.xml` и `robots.txt` — всё файловыми конвенциями App Router, без
единого `<head>`-тега руками.

## Два вида метаданных

**Статические** — объект `metadata`, мы пользуемся ими с главы 02:

```tsx
// app/layout.tsx
export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'),
  title: {
    template: '%s — TechShop',
    default: 'TechShop',
  },
  description: 'TechShop — учебный магазин электроники…',
};

// app/products/page.tsx
export const metadata: Metadata = { title: 'Каталог' };
```

Новичок здесь — **`metadataBase`**: база, относительно которой Next
разворачивает относительные URL (og:image, canonical). Без неё на проде
ссылки в OG-тегах указывали бы на localhost.

**Динамические** — функция `generateMetadata`, когда заголовок зависит от
данных. Страница товара (`app/products/[slug]/page.tsx`):

```tsx
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    // Тот же запрос, что и в компоненте страницы: request memoization
    // склеит их в один реальный вызов API (глава 05).
    const product = await getProduct(slug);
    return {
      title: product.title,
      description: product.description,
      openGraph: {
        title: product.title,
        description: product.description,
      },
    };
  } catch (e) {
    // Метаданные не должны ронять страницу: 404 обработает сам page.
    if (e instanceof ApiError && e.status === 404) {
      return { title: 'Товар не найден' };
    }
    throw e;
  }
}
```

Главный вопрос новичка: «`getProduct` вызывается и здесь, и в компоненте —
это же два запроса к API?» Нет. **Request memoization** (слой №1 из главы 05)
дедуплицирует одинаковые fetch в рамках одного рендера: реальный запрос один,
`generateMetadata` и страница делят результат. Поэтому пишем код «как удобно»,
а не протаскиваем данные через пропсы.

Проверка:

```bash
$ curl -s localhost:3000/products/aerobook-14 | grep -oP '<title>[^<]+</title>'
<title>AeroBook 14 — TechShop</title>
```

Шаблон из layout (`%s — TechShop`) применился к title страницы автоматически.

## OG-изображение: карточка, которую видно в мессенджере

Файл `opengraph-image.tsx` рядом с `page.tsx` — ещё одна конвенция: Next сам
добавит `<meta property="og:image" …>` на страницы этого сегмента и создаст
маршрут, отдающий картинку. Рисуем её JSX-ом через `ImageResponse`:

```tsx
import { ImageResponse } from 'next/og';
import { getProduct } from '@/lib/api/products';
import { formatPrice } from '@/lib/format';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Карточка товара TechShop';

// Satori (движок next/og) не использует системные шрифты и не умеет woff2.
// Официальный приём: попросить у Google Fonts субсет TTF ровно под наш текст
// (параметр text=) — файл выходит крошечным и содержит и кириллицу, и ₽.
async function loadGoogleFont(text: string): Promise<ArrayBuffer> {
  const url = `https://fonts.googleapis.com/css2?family=Inter:wght@700&text=${encodeURIComponent(text)}`;
  const css = await (await fetch(url)).text();
  const resource = css.match(
    /src: url\((.+?)\) format\('(opentype|truetype)'\)/,
  );
  if (resource) {
    const response = await fetch(resource[1]);
    if (response.ok) return response.arrayBuffer();
  }
  throw new Error('Не удалось загрузить шрифт для OG-изображения');
}

export default async function OpengraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProduct(slug);
  const price = formatPrice(product.price);
  const text = `TechShop${product.title}${price}`;

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 80,
        backgroundColor: '#09090b',
        color: '#fafafa',
        fontFamily: 'Inter',
      }}
    >
      <div style={{ display: 'flex', fontSize: 36, color: '#2dd4bf' }}>
        TechShop
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'flex', fontSize: 72, fontWeight: 700 }}>
          {product.title}
        </div>
        <div style={{ display: 'flex', fontSize: 48, color: '#a1a1aa' }}>
          {price}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        {
          name: 'Inter',
          data: await loadGoogleFont(text),
          weight: 700,
          style: 'normal',
        },
      ],
    },
  );
}
```

Под капотом — **Satori**: он превращает ограниченное подмножество
HTML/CSS (flexbox, без grid; каждый `<div>` с детьми обязан иметь явный
`display: flex`) в SVG, а затем в PNG. Две ловушки, которые мы обошли:

1. **Шрифты.** Satori не видит системные шрифты и не понимает woff2.
   Хелпер `loadGoogleFont` использует трюк с параметром `text=`:
   Google Fonts отдаёт TTF-субсет только из нужных нам символов — пара
   килобайт, зато с кириллицей и знаком ₽.
2. **`generateMetadata` не должен указывать `openGraph.images`** — иначе он
   переопределит картинку из файловой конвенции. Title/description — из
   функции, картинка — из файла.

Результат — `GET /products/aerobook-14/opengraph-image` отдаёт PNG 1200×630:
тёмная карточка, бирюзовый логотип, «AeroBook 14», «89 900 ₽». Посмотреть,
как это увидят соцсети: расширение вкладки «Open Graph» в DevTools или
opengraph.xyz.

## sitemap.ts и robots.ts

Тоже файловые конвенции — TypeScript вместо XML руками:

```ts
// app/sitemap.ts -> GET /sitemap.xml
import type { MetadataRoute } from 'next';
import { getProducts } from '@/lib/api/products';

const BASE_URL = process.env.SITE_URL ?? 'http://localhost:3000';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { items } = await getProducts({ limit: 48 });

  const products = items.map((product) => ({
    url: `${BASE_URL}/products/${product.slug}`,
    lastModified: new Date(product.createdAt),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  return [
    { url: BASE_URL, changeFrequency: 'daily', priority: 1 },
    { url: `${BASE_URL}/products`, changeFrequency: 'daily', priority: 0.9 },
    ...products,
  ];
}
```

```ts
// app/robots.ts -> GET /robots.txt
import type { MetadataRoute } from 'next';

const BASE_URL = process.env.SITE_URL ?? 'http://localhost:3000';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Личные разделы поисковикам не нужны.
      disallow: ['/account', '/cart', '/api'],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
```

Sitemap асинхронный и ходит в API — 26 URL (главная, каталог, 24 товара)
всегда актуальны. Проверка: `curl localhost:3000/sitemap.xml | grep -c '<url>'`
→ `26`; `curl localhost:3000/robots.txt`.

Семейство файловых конвенций метаданных шире: `favicon.ico` (у нас со
скаффолда), `icon.png`, `apple-icon.png`, `twitter-image.tsx` — принцип тот же.

## Что мы узнали

- `metadata` для статики, `generateMetadata` для данных; `title.template`
  из layout применяется к детям; `metadataBase` обязателен для прода.
- Request memoization позволяет звать `getProduct` и в metadata, и в page —
  запрос один.
- `opengraph-image.tsx` + `ImageResponse` — OG-карточки кодом; Satori требует
  явный flex и собственные шрифты (трюк `text=` для субсета с кириллицей).
- `sitemap.ts`/`robots.ts` — живые sitemap и robots без XML руками.
- Файловая картинка + `openGraph` без `images` в функции — чтобы конвенция
  не была переопределена.

## Документация

- generateMetadata: <https://nextjs.org/docs/app/api-reference/functions/generate-metadata>
- opengraph-image: <https://nextjs.org/docs/app/api-reference/file-conventions/metadata/opengraph-image>
- ImageResponse: <https://nextjs.org/docs/app/api-reference/functions/image-response>
- sitemap: <https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap>
- robots: <https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots>
