import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ApiError } from '@/lib/api/client';
import { getOrder } from '@/lib/api/orders';
import type { Order } from '@/lib/api/types';
import { getToken } from '@/lib/auth/session';
import { CartBadgeSync } from '@/components/cart/cart-badge-sync';
import { Price } from '@/components/product/price';
import { formatDate, formatOrderStatus } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Заказ',
};

export default async function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const token = await getToken();
  if (!token) redirect('/login?from=/account/orders');

  let order: Order;
  try {
    order = await getOrder(token, id);
  } catch (e) {
    // Чужой или несуществующий заказ API прячет за 404.
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }

  return (
    <article>
      {/* Сюда попадают сразу после checkout — синхронизируем бейдж корзины */}
      <CartBadgeSync />

      <nav className="mb-6 text-sm text-zinc-500">
        <Link href="/account/orders" className="hover:text-zinc-900">
          Мои заказы
        </Link>
        {' / '}
        <span className="text-zinc-900">
          Заказ от {formatDate(order.createdAt)}
        </span>
      </nav>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-bold tracking-tight">
          Заказ от {formatDate(order.createdAt)}
        </h2>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
          {formatOrderStatus(order.status)}
        </span>
      </div>

      <ul className="divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white">
        {order.items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-2 p-5"
          >
            <div>
              <p className="font-medium">{item.title}</p>
              <p className="mt-1 text-sm text-zinc-500">
                <Price kopecks={item.price} /> × {item.quantity}
              </p>
            </div>
            <Price
              kopecks={item.price * item.quantity}
              className="font-semibold"
            />
          </li>
        ))}
        <li className="flex items-center justify-between p-5 font-bold">
          <span>Итого</span>
          <Price kopecks={order.total} className="text-lg" />
        </li>
      </ul>
    </article>
  );
}
