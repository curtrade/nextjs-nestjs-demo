import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';

// Вторая линия защиты после proxy: тот проверял лишь наличие cookie,
// здесь токен реально проверяется на API (просроченный -> null -> login).
export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login?from=/account/orders');

  return (
    <div className="py-4">
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Кабинет</h1>
        <p className="text-sm text-zinc-500">
          {user.name} · {user.email}
        </p>
      </div>
      {children}
    </div>
  );
}
