import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartProvider, useCart } from './cart-context';

function Probe() {
  const { count, setCount } = useCart();
  return (
    <>
      <span data-testid="count">{count}</span>
      <button onClick={() => setCount(5)}>обновить бейдж</button>
    </>
  );
}

// Управляемый fetch: «сервер думает», пока тест сам не ответит.
let resolveFetch!: (cart: { totalQuantity: number } | null) => void;

describe('CartProvider', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveFetch = (cart) =>
              resolve(
                new Response(JSON.stringify(cart), {
                  status: 200,
                  headers: { 'Content-Type': 'application/json' },
                }),
              );
          }),
      ),
    );
  });

  it('при загрузке узнаёт количество у /api/cart', async () => {
    render(
      <CartProvider>
        <Probe />
      </CartProvider>,
    );

    await act(async () => resolveFetch({ totalQuantity: 3 }));

    await waitFor(() =>
      expect(screen.getByTestId('count')).toHaveTextContent('3'),
    );
  });

  it('медленный mount-fetch не перетирает свежее значение из action', async () => {
    const user = userEvent.setup();
    render(
      <CartProvider>
        <Probe />
      </CartProvider>,
    );

    // Пользователь успел добавить товар, пока /api/cart ещё «думает».
    await user.click(screen.getByRole('button', { name: 'обновить бейдж' }));
    expect(screen.getByTestId('count')).toHaveTextContent('5');

    // Запоздавший ответ со старым количеством не должен победить.
    await act(async () => resolveFetch({ totalQuantity: 0 }));

    expect(screen.getByTestId('count')).toHaveTextContent('5');
  });
});
