import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { CartProvider } from '@/lib/cart-context';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin', 'cyrillic'],
});

export const metadata: Metadata = {
  // База для относительных URL в og:image, canonical и т.п.
  metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'),
  title: {
    template: '%s — TechShop',
    default: 'TechShop',
  },
  description:
    'TechShop — учебный магазин электроники на Next.js App Router и NestJS.',
};

export default function RootLayout({
  children,
  modal,
}: Readonly<{
  children: React.ReactNode;
  modal: React.ReactNode; // parallel-слот @modal (глава 11)
}>) {
  return (
    <html lang="ru" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {/* Клиентский провайдер с серверными children: layout, Header
            и страницы остаются server components (паттерн из главы 07). */}
        <CartProvider>
          <Header />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
            {children}
          </main>
          <Footer />
          {/* Слот рендерится ПАРАЛЛЕЛЬНО children: на обычных страницах
              здесь null (default.tsx), при перехвате — модалка. Внутри
              CartProvider, т.к. в QuickView есть AddToCartButton. */}
          {modal}
        </CartProvider>
      </body>
    </html>
  );
}
