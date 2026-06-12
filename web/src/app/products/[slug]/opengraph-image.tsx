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
          data: await loadGoogleFont(text),
          weight: 700,
          style: 'normal',
        },
      ],
    },
  );
}
