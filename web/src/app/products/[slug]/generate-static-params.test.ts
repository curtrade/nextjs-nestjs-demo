import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProductsPage } from '@/lib/api/types';

vi.mock('@/lib/api/products', () => ({
  getProducts: vi.fn(),
  getProduct: vi.fn(),
}));

const page: ProductsPage = {
  items: [
    {
      id: 'p1',
      slug: 'aerobook-14',
      title: 'AeroBook 14',
      description: '',
      price: 8_990_000,
      imageUrl: 'https://picsum.photos/seed/laptop-1/800/600',
      stock: 12,
      categoryId: 'c1',
      createdAt: '2026-06-01T00:00:00.000Z',
    },
  ],
  total: 1,
  page: 1,
  limit: 48,
  pages: 1,
};

// Значение env читается при импорте модуля страницы,
// поэтому каждый тест импортирует его заново (resetModules).
async function importPage() {
  vi.resetModules();
  return import('./page');
}

describe('generateStaticParams', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('возвращает слаги товаров из API', async () => {
    const { getProducts } = await import('@/lib/api/products');
    vi.mocked(getProducts).mockResolvedValue(page);
    const { generateStaticParams } = await importPage();

    await expect(generateStaticParams!()).resolves.toEqual([
      { slug: 'aerobook-14' },
    ]);
  });

  it('не экспортируется при NEXT_BUILD_SKIP_SSG=1 — маршрут остаётся динамическим', async () => {
    vi.stubEnv('NEXT_BUILD_SKIP_SSG', '1');
    const { generateStaticParams } = await importPage();

    // Вернуть [] недостаточно: Next пометил бы маршрут как SSG без путей
    // и упал бы в рантайме на cookies() («static to dynamic at runtime»).
    expect(generateStaticParams).toBeUndefined();
  });
});
