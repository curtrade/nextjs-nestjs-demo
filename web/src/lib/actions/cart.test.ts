import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addToCart, updateCartItem } from './cart';
import type { Cart } from '@/lib/api/types';

// Server action тестируем как обычную функцию: cookie-хранилище
// и сетевой слой подменяем, проверяем поведение, а не транспорт.
const cookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};

vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve(cookieStore),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const liveCart = {
  id: 'fresh',
  items: [],
  totalQuantity: 1,
  totalPrice: 100,
} as unknown as Cart;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Мини-роутер вместо реального API: ключ — «METHOD путь».
function stubApi(routes: Record<string, () => Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const path = url.replace(/^https?:\/\/[^/]+/, '');
      const key = `${init?.method ?? 'GET'} ${path}`;
      const route = routes[key];
      if (!route) throw new Error(`Неожиданный запрос: ${key}`);
      return Promise.resolve(route());
    }),
  );
}

describe('addToCart', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    cookieStore.get.mockReset();
    cookieStore.set.mockReset();
  });

  it('пересоздаёт корзину и повторяет добавление, если cartId протух', async () => {
    cookieStore.get.mockReturnValue({ value: 'dead' });
    stubApi({
      'POST /carts/dead/items': () =>
        jsonResponse(404, { message: 'Корзина не найдена' }),
      'GET /carts/dead': () =>
        jsonResponse(404, { message: 'Корзина не найдена' }),
      'POST /carts': () => jsonResponse(201, liveCart),
      'POST /carts/fresh/items': () => jsonResponse(201, liveCart),
    });

    const result = await addToCart('p-1', 1);

    expect(result).toEqual({ cart: liveCart });
    expect(cookieStore.set).toHaveBeenCalledWith(
      'cartId',
      'fresh',
      expect.objectContaining({ httpOnly: true }),
    );
  });

  it('возвращает { error } с сообщением API вместо throw', async () => {
    cookieStore.get.mockReturnValue({ value: 'live' });
    stubApi({
      'POST /carts/live/items': () =>
        jsonResponse(400, { message: 'Недостаточно товара' }),
    });

    const result = await addToCart('p-1', 99);

    expect(result).toEqual({ error: 'Недостаточно товара' });
  });

  it('404 товара не пересоздаёт живую корзину', async () => {
    cookieStore.get.mockReturnValue({ value: 'live' });
    stubApi({
      'POST /carts/live/items': () =>
        jsonResponse(404, { message: 'Товар не найден' }),
      'GET /carts/live': () => jsonResponse(200, liveCart),
    });

    const result = await addToCart('ghost', 1);

    expect(result).toEqual({ error: 'Товар не найден' });
    expect(cookieStore.set).not.toHaveBeenCalled();
  });
});

describe('updateCartItem', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    cookieStore.get.mockReset();
    cookieStore.set.mockReset();
  });

  it('без cookie возвращает { error }, а не бросает', async () => {
    cookieStore.get.mockReturnValue(undefined);

    const result = await updateCartItem('i-1', 2);

    expect(result).toEqual({ error: 'Корзина не найдена' });
  });
});
