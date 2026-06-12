import Link from 'next/link';
import { logout } from '@/lib/actions/auth';
import { getCurrentUser } from '@/lib/auth/session';
import { CartBadge } from './cart-badge';

// Header читает cookies (через getCurrentUser) и живёт в корневом layout —
// поэтому ВСЁ приложение рендерится динамически. Осознанная цена, см. главу 10.
export async function Header() {
  // Если API недоступен, шапка деградирует до «гостя», а не роняет
  // весь layout (упавший layout утянул бы приложение в global-error).
  const user = await getCurrentUser().catch(() => null);

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
        <Link href="/" className="text-lg font-bold tracking-tight">
          Tech<span className="text-teal-600">Shop</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm font-medium text-zinc-600">
          <Link
            href="/products"
            className="transition-colors hover:text-zinc-900"
          >
            Каталог
          </Link>
          <Link
            href="/cart"
            className="relative transition-colors hover:text-zinc-900"
          >
            Корзина
            <CartBadge />
          </Link>
          {user ? (
            <>
              <Link
                href="/account/orders"
                className="transition-colors hover:text-zinc-900"
              >
                {user.name}
              </Link>
              <form action={logout}>
                <button
                  type="submit"
                  className="cursor-pointer transition-colors hover:text-zinc-900"
                >
                  Выйти
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/login"
              className="transition-colors hover:text-zinc-900"
            >
              Войти
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
