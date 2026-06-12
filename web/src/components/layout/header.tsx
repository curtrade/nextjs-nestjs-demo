import Link from 'next/link';

const NAV_LINKS = [
  { href: '/products', label: 'Каталог' },
  { href: '/cart', label: 'Корзина' },
  { href: '/login', label: 'Войти' },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
        <Link href="/" className="text-lg font-bold tracking-tight">
          Tech<span className="text-teal-600">Shop</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm font-medium text-zinc-600">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-zinc-900"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
