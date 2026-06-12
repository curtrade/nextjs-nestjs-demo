import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { removeCartItem, updateCartItem } from '@/lib/actions/cart';
import { CartItems } from './cart-items';
import type { Cart, Product } from '@/lib/api/types';

vi.mock('@/lib/actions/cart', () => ({
  updateCartItem: vi.fn(),
  removeCartItem: vi.fn(),
}));

const setCount = vi.fn();
vi.mock('@/lib/cart-context', () => ({
  useCart: () => ({ count: 0, setCount }),
}));

const product: Product = {
  id: 'p1',
  slug: 'aerobook-14',
  title: 'AeroBook 14',
  description: 'Лёгкий ультрабук',
  price: 8_990_000,
  imageUrl: 'https://picsum.photos/seed/laptop-1/800/600',
  stock: 12,
  categoryId: 'c1',
  createdAt: '2026-06-01T00:00:00.000Z',
};

const cart: Cart = {
  id: 'cart1',
  items: [{ id: 'i1', quantity: 1, productId: 'p1', product }],
  totalQuantity: 1,
  totalPrice: 8_990_000,
};

describe('CartItems (optimistic)', () => {
  beforeEach(() => {
    vi.mocked(updateCartItem).mockReset();
    vi.mocked(removeCartItem).mockReset();
    setCount.mockReset();
  });

  it('показывает новое количество мгновенно, не дожидаясь сервера', async () => {
    // Управляемый промис: «сервер думает», пока мы не разрешим его сами.
    let finishServer!: (value: { cart: Cart }) => void;
    vi.mocked(updateCartItem).mockImplementation(
      () =>
        new Promise<{ cart: Cart }>((resolve) => {
          finishServer = resolve;
        }),
    );
    const user = userEvent.setup();
    render(<CartItems initialCart={cart} />);

    await user.click(
      screen.getByRole('button', { name: /Увеличить количество/ }),
    );

    // Количество уже 2, хотя сервер ещё не ответил.
    await waitFor(() => expect(screen.getByText('2')).toBeInTheDocument());
    expect(updateCartItem).toHaveBeenCalledWith('i1', 2);
    expect(setCount).not.toHaveBeenCalled();

    // Завершаем «серверный» запрос, чтобы висящий transition
    // не утёк в следующие тесты.
    finishServer({
      cart: {
        ...cart,
        items: [{ ...cart.items[0], quantity: 2 }],
        totalQuantity: 2,
        totalPrice: 17_980_000,
      },
    });
    await waitFor(() => expect(setCount).toHaveBeenCalledWith(2));
  });

  it('откатывает количество и показывает ошибку из результата { error }', async () => {
    vi.mocked(updateCartItem).mockResolvedValue({
      error: 'Недостаточно товара на складе',
    });
    const user = userEvent.setup();
    render(<CartItems initialCart={cart} />);

    await user.click(
      screen.getByRole('button', { name: /Увеличить количество/ }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Недостаточно товара на складе',
    );
    // Optimistic-значение откатилось к подтверждённому.
    await waitFor(() => expect(screen.getByText('1')).toBeInTheDocument());
    expect(setCount).not.toHaveBeenCalled();
  });

  it('удаление позиции опустошает корзину и обновляет бейдж из ответа', async () => {
    vi.mocked(removeCartItem).mockResolvedValue({
      cart: { id: 'cart1', items: [], totalQuantity: 0, totalPrice: 0 },
    });
    const user = userEvent.setup();
    render(<CartItems initialCart={cart} />);

    await user.click(screen.getByRole('button', { name: /Удалить/ }));

    expect(await screen.findByText(/Корзина пуста/)).toBeInTheDocument();
    await waitFor(() => expect(setCount).toHaveBeenCalledWith(0));
  });
});
