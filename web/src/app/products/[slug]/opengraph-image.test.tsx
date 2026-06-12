import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ImageResponse } from 'next/og';
import { notFound } from 'next/navigation';
import { ApiError } from '@/lib/api/client';
import { getProduct } from '@/lib/api/products';
import type { ProductDetail } from '@/lib/api/types';
import OpengraphImage from './opengraph-image';

vi.mock('@/lib/api/products', () => ({ getProduct: vi.fn() }));
vi.mock('next/og', () => ({ ImageResponse: vi.fn() }));
vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

const product = {
  title: 'AeroBook 14',
  price: 8_990_000,
} as unknown as ProductDetail;

describe('OpengraphImage', () => {
  beforeEach(() => {
    vi.mocked(getProduct).mockReset();
    vi.mocked(ImageResponse).mockClear();
    vi.unstubAllGlobals();
  });

  it('несуществующий товар отвечает 404 через notFound(), а не 500', async () => {
    vi.mocked(getProduct).mockRejectedValue(
      new ApiError(404, 'Товар не найден'),
    );

    await expect(
      OpengraphImage({ params: Promise.resolve({ slug: 'nope' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(notFound).toHaveBeenCalled();
  });

  it('прочие ошибки API пробрасываются', async () => {
    vi.mocked(getProduct).mockRejectedValue(new ApiError(500, 'boom'));

    await expect(
      OpengraphImage({ params: Promise.resolve({ slug: 'x' }) }),
    ).rejects.toThrow('boom');
  });

  it('шрифт берётся из файла репозитория, без походов в сеть', async () => {
    vi.mocked(getProduct).mockResolvedValue(product);
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    await OpengraphImage({ params: Promise.resolve({ slug: 'aerobook-14' }) });

    expect(fetchSpy).not.toHaveBeenCalled();
    const [, options] = vi.mocked(ImageResponse).mock.calls[0] as [
      unknown,
      { fonts: { name: string; data: Buffer }[] },
    ];
    expect(options.fonts[0].data.byteLength).toBeGreaterThan(0);
  });
});
