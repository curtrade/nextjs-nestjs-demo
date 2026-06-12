import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkout } from '@/lib/actions/orders';
import { CheckoutButton } from './checkout-button';

vi.mock('@/lib/actions/orders', () => ({
  checkout: vi.fn(),
}));

describe('CheckoutButton', () => {
  beforeEach(() => {
    vi.mocked(checkout).mockReset();
  });

  it('рендерит кнопку оформления', () => {
    render(<CheckoutButton />);
    expect(
      screen.getByRole('button', { name: 'Оформить заказ' }),
    ).toBeInTheDocument();
  });

  it('показывает ошибку action («Корзина пуста» из другой вкладки)', async () => {
    vi.mocked(checkout).mockResolvedValue({ error: 'Корзина пуста' });
    const user = userEvent.setup();
    render(<CheckoutButton />);

    await user.click(screen.getByRole('button', { name: 'Оформить заказ' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Корзина пуста');
  });
});
