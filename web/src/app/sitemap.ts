import type { MetadataRoute } from 'next';
import { getProducts } from '@/lib/api/products';

const BASE_URL = process.env.SITE_URL ?? 'http://localhost:3000';

// Файловая конвенция: app/sitemap.ts -> GET /sitemap.xml
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { items } = await getProducts({ limit: 48 });

  const products = items.map((product) => ({
    url: `${BASE_URL}/products/${product.slug}`,
    lastModified: new Date(product.createdAt),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  return [
    {
      url: BASE_URL,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${BASE_URL}/products`,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    ...products,
  ];
}
