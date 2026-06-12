import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchInput } from './search-input';

const replace = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams('category=laptops&page=2'),
}));

function type(value: string) {
  fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
}

describe('SearchInput', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    replace.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('не дёргает router на каждый символ — ждёт паузу 300 мс (debounce)', () => {
    render(<SearchInput />);

    // Пользователь печатает четыре символа подряд.
    type('a');
    type('ae');
    type('aer');
    type('aero');
    expect(replace).not.toHaveBeenCalled();

    // Пауза меньше debounce — навигации всё ещё нет.
    vi.advanceTimersByTime(200);
    expect(replace).not.toHaveBeenCalled();

    // Пауза добралась до 300 мс — одна навигация, не четыре.
    vi.advanceTimersByTime(100);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it('сохраняет прочие параметры, пишет search и сбрасывает page', () => {
    render(<SearchInput />);

    type('aero');
    vi.advanceTimersByTime(300);

    expect(replace).toHaveBeenCalledWith(
      '/products?category=laptops&search=aero',
    );
  });

  it('удаляет search из URL, когда поле очистили', () => {
    render(<SearchInput />);

    type('aero');
    vi.advanceTimersByTime(300);
    type('');
    vi.advanceTimersByTime(300);

    expect(replace).toHaveBeenLastCalledWith('/products?category=laptops');
  });
});
