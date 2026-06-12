import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { notFound } from 'next/navigation';
import { ApiError } from '@/lib/api/client';
import { getProduct } from '@/lib/api/products';
import { formatPrice } from '@/lib/format';
import type { ProductDetail } from '@/lib/api/types';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Карточка товара TechShop';

// Satori (движок next/og) не использует системные шрифты и не умеет woff2.
// Шрифт лежит в репозитории (web/assets, субсет Inter Bold: латиница,
// кириллица, ₽). Рантайм-запрос в Google Fonts делал бы каждую OG-картинку
// заложником чужого сервиса: в изолированной сети (Docker) все они
// отвечали бы 500. Литеральный путь от process.cwd() важен — по нему
// file tracing включает файл в standalone-сборку.
function loadFont(): Promise<Buffer> {
  return readFile(join(process.cwd(), 'assets/inter-bold.ttf'));
}

export default async function OpengraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let product: ProductDetail;
  try {
    product = await getProduct(slug);
  } catch (e) {
    // Соцсети дёргают OG-картинку и по битым ссылкам: 404 честнее 500.
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }

  const price = formatPrice(product.price);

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
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
        }}
      >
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
          data: await loadFont(),
          weight: 700,
          style: 'normal',
        },
      ],
    },
  );
}
