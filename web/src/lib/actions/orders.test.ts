import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkout } from './orders';

const cookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};

vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve(cookieStore),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
// redirect в Next работает через исключение — имитируем.
vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function withCookies(values: Record<string, string>) {
  cookieStore.get.mockImplementation((name: string) =>
    values[name] !== undefined ? { value: values[name] } : undefined,
  );
}

const formData = new FormData();
const prev = { error: null };

describe('checkout', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    cookieStore.get.mockReset();
    cookieStore.delete.mockReset();
  });

  it('успех: чистит cookie и уводит на страницу заказа', async () => {
    withCookies({ token: 't', cartId: 'c1' });
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(201, { id: 'o-1' }))),
    );

    await expect(checkout(prev, formData)).rejects.toThrow(
      'NEXT_REDIRECT:/account/orders/o-1',
    );
    expect(cookieStore.delete).toHaveBeenCalledWith('cartId');
  });

  it('400 «Корзина пуста» возвращает { error }, а не роняет страницу', async () => {
    withCookies({ token: 't', cartId: 'c1' });
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(jsonResponse(400, { message: 'Корзина пуста' })),
      ),
    );

    await expect(checkout(prev, formData)).resolves.toEqual({
      error: 'Корзина пуста',
    });
  });

  it('404 протухшей корзины возвращает { error } и удаляет cookie', async () => {
    withCookies({ token: 't', cartId: 'dead' });
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(jsonResponse(404, { message: 'Корзина не найдена' })),
      ),
    );

    await expect(checkout(prev, formData)).resolves.toEqual({
      error: 'Корзина не найдена',
    });
    expect(cookieStore.delete).toHaveBeenCalledWith('cartId');
  });

  it('401 уводит на логин с возвратом в корзину', async () => {
    withCookies({ token: 'expired', cartId: 'c1' });
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(jsonResponse(401, { message: 'Unauthorized' })),
      ),
    );

    await expect(checkout(prev, formData)).rejects.toThrow(
      'NEXT_REDIRECT:/login?from=/cart',
    );
  });
});
