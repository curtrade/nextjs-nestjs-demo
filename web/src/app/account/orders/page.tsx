import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getOrders } from '@/lib/api/orders';
import { getToken } from '@/lib/auth/session';
import { Price } from '@/components/product/price';
import { formatDate, formatOrderStatus } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Мои заказы',
};

export default async function OrdersPage() {
  const token = await getToken();
  if (!token) redirect('/login?from=/account/orders');

  const orders = await getOrders(token);

  if (orders.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-500">
        Заказов пока нет.{' '}
        <Link
          href="/products"
          className="font-medium text-teal-700 hover:underline"
        >
          В каталог
        </Link>
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {orders.map((order) => (
        <li key={order.id}>
          <Link
            href={`/account/orders/${order.id}`}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-5 transition-shadow hover:shadow-md"
          >
            <div>
              <p className="font-medium">
                Заказ от {formatDate(order.createdAt)}
              </p>
              <p className="mt-1 text-sm text-zinc-500">
                {formatOrderStatus(order.status)} · позиций:{' '}
                {order.items.length}
              </p>
            </div>
            <Price kopecks={order.total} className="text-lg font-bold" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
