import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCart } from '@/lib/api/carts';
import { CartItems } from '@/components/cart/cart-items';

export const metadata: Metadata = {
  title: 'Корзина',
};

export default async function CartPage() {
  // cookies() делает маршрут динамическим — для корзины так и нужно.
  const cookieStore = await cookies();
  const cartId = cookieStore.get('cartId')?.value;
  const cart = cartId ? await getCart(cartId) : null;

  return (
    <div className="py-4">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Корзина</h1>
      {cart && cart.items.length > 0 ? (
        <CartItems initialCart={cart} />
      ) : (
        <p className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
          Корзина пуста.{' '}
          <Link
            href="/products"
            className="font-medium text-teal-700 hover:underline"
          >
            В каталог
          </Link>
        </p>
      )}
    </div>
  );
}
