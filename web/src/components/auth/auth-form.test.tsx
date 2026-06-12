import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { login } from '@/lib/actions/auth';
import { AuthForm } from './auth-form';

// Server actions подменяем: jsdom не умеет настоящие POST к Next.
vi.mock('@/lib/actions/auth', () => ({
  login: vi.fn(),
  register: vi.fn(),
}));

describe('AuthForm', () => {
  beforeEach(() => {
    vi.mocked(login).mockReset();
  });

  it('режим login: email и пароль, поля имени нет', () => {
    render(<AuthForm mode="login" />);

    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Пароль')).toBeInTheDocument();
    expect(screen.queryByLabelText('Имя')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Войти' })).toBeInTheDocument();
  });

  it('режим register: добавляется поле имени', () => {
    render(<AuthForm mode="register" />);

    expect(screen.getByLabelText('Имя')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Зарегистрироваться' }),
    ).toBeInTheDocument();
  });

  it('показывает ошибку, которую вернул action', async () => {
    vi.mocked(login).mockResolvedValue({
      error: 'Неверный email или пароль',
    });
    const user = userEvent.setup();
    render(<AuthForm mode="login" />);

    await user.type(screen.getByLabelText('Email'), 'demo@techshop.dev');
    await user.type(screen.getByLabelText('Пароль'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Войти' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Неверный email или пароль',
    );
  });
});
