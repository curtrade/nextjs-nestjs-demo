import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addToCart } from '@/lib/actions/cart';
import { AddToCartButton } from './add-to-cart-button';
import type { Cart } from '@/lib/api/types';

// Server action подменяем целиком: в jsdom нет сервера.
vi.mock('@/lib/actions/cart', () => ({
  addToCart: vi.fn(),
}));

const setCount = vi.fn();
vi.mock('@/lib/cart-context', () => ({
  useCart: () => ({ count: 0, setCount }),
}));

const cart = {
  id: 'cart-1',
  items: [],
  totalQuantity: 3,
  totalPrice: 100,
} as unknown as Cart;

describe('AddToCartButton', () => {
  beforeEach(() => {
    vi.mocked(addToCart).mockReset();
    setCount.mockReset();
  });

  it('вызывает action с productId и выбранным количеством', async () => {
    vi.mocked(addToCart).mockResolvedValue({ cart });
    const user = userEvent.setup();
    render(<AddToCartButton productId="p-1" />);

    await user.click(
      screen.getByRole('button', { name: 'Увеличить количество' }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Увеличить количество' }),
    );
    await user.click(screen.getByRole('button', { name: 'В корзину' }));

    await waitFor(() => expect(addToCart).toHaveBeenCalledWith('p-1', 3));
  });

  it('после успеха обновляет бейдж из ответа action', async () => {
    vi.mocked(addToCart).mockResolvedValue({ cart });
    const user = userEvent.setup();
    render(<AddToCartButton productId="p-1" />);

    await user.click(screen.getByRole('button', { name: 'В корзину' }));

    await waitFor(() => expect(setCount).toHaveBeenCalledWith(3));
    expect(screen.getByText('Добавлено в корзину')).toBeInTheDocument();
  });

  it('количество не опускается ниже 1', async () => {
    const user = userEvent.setup();
    render(<AddToCartButton productId="p-1" />);

    await user.click(
      screen.getByRole('button', { name: 'Уменьшить количество' }),
    );
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('показывает сообщение API из результата { error }', async () => {
    vi.mocked(addToCart).mockResolvedValue({ error: 'Недостаточно товара' });
    const user = userEvent.setup();
    render(<AddToCartButton productId="p-1" />);

    await user.click(screen.getByRole('button', { name: 'В корзину' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Недостаточно товара',
    );
    expect(setCount).not.toHaveBeenCalled();
  });

  it('показывает запасной текст, если action упал', async () => {
    vi.mocked(addToCart).mockRejectedValue(new Error('boom'));
    const user = userEvent.setup();
    render(<AddToCartButton productId="p-1" />);

    await user.click(screen.getByRole('button', { name: 'В корзину' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Не удалось добавить в корзину',
    );
    expect(setCount).not.toHaveBeenCalled();
  });
});
