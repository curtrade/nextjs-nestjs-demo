# Глава 08. Server Actions: корзина по-настоящему

## Цель главы

Оживить кнопку «В корзину» и собрать страницу `/cart`: изменение количества,
удаление позиций, итоговая сумма. Инструмент главы — **Server Actions**:
серверные функции, которые можно вызывать из клиентского кода как обычные.

## Что такое Server Action

```ts
'use server';

export async function addToCart(productId: string, quantity: number) { … }
```

Директива `'use server'` наверху файла превращает все его экспорты в server
actions. Клиентский компонент импортирует такую функцию и «просто вызывает»,
но под капотом происходит другое:

1. На клиент попадает не код функции, а **ссылка** на неё (id действия).
2. Вызов превращается в **POST-запрос** к серверу Next: аргументы
   сериализуются, на сервере выполняется настоящая функция, результат
   сериализуется обратно.
3. Аргументы и результат должны быть сериализуемыми (объекты, массивы,
   примитивы, FormData — да; классы, функции — нет).

Это «RPC для ленивых»: ни ручных эндпоинтов, ни fetch-обвязки, ни JSON.parse —
и при этом полный доступ к серверным возможностям: cookies, БД, приватные API.

## actions/cart.ts

`src/lib/actions/cart.ts` целиком:

```ts
'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { apiFetch } from '@/lib/api/client';
import type { Cart } from '@/lib/api/types';

async function getOrCreateCartId(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get('cartId')?.value;
  if (existing) return existing;
  const cart = await apiFetch<Cart>('/carts', { method: 'POST' });
  // Ставить cookie можно только в server action или route handler —
  // при рендере страницы ответ уже отправляется, заголовки не изменить.
  cookieStore.set('cartId', cart.id, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return cart.id;
}

export async function addToCart(
  productId: string,
  quantity: number,
): Promise<Cart> {
  const cartId = await getOrCreateCartId();
  const cart = await apiFetch<Cart>(`/carts/${cartId}/items`, {
    method: 'POST',
    body: JSON.stringify({ productId, quantity }),
  });
  revalidatePath('/cart');
  return cart;
}

export async function updateCartItem(
  itemId: string,
  quantity: number,
): Promise<Cart> {
  const cookieStore = await cookies();
  const cartId = cookieStore.get('cartId')?.value;
  if (!cartId) throw new Error('Корзина не найдена');
  const cart = await apiFetch<Cart>(`/carts/${cartId}/items/${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
  revalidatePath('/cart');
  return cart;
}

export async function removeCartItem(itemId: string): Promise<Cart> {
  const cookieStore = await cookies();
  const cartId = cookieStore.get('cartId')?.value;
  if (!cartId) throw new Error('Корзина не найдена');
  const cart = await apiFetch<Cart>(`/carts/${cartId}/items/${itemId}`, {
    method: 'DELETE',
  });
  revalidatePath('/cart');
  return cart;
}
```

Три важных момента:

- **Cookie ставится в action.** `getOrCreateCartId` при первой покупке создаёт
  корзину в API и кладёт её id в httpOnly-cookie. В обычном серверном
  компоненте `cookieStore.set(...)` бросит ошибку — HTML уже стримится,
  заголовки уехали. Action же — это отдельный POST-запрос, у него свой ответ.
- **`revalidatePath('/cart')`** после каждой мутации: сбрасывает кэш страницы
  корзины (включая Router Cache в браузере) — зайдя на `/cart`, пользователь
  гарантированно увидит свежие данные, а не закэшированный рендер.
- **Action возвращает обновлённую корзину** — компоненты обновят бейдж
  и список без второго запроса.

## Кнопка «В корзину»: TDD

Логика кнопки: степпер количества (не меньше 1), вызов action, обновление
бейджа из ответа, состояния «добавляем…/добавлено/ошибка». Сначала тест —
`src/components/product/add-to-cart-button.test.tsx`:

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addToCart } from '@/lib/actions/cart';
import { AddToCartButton } from './add-to-cart-button';
import type { Cart } from '@/lib/api/types';

// Server action подменяем целиком: в jsdom нет сервера.
vi.mock('@/lib/actions/cart', () => ({
  addToCart: vi.fn(),
}));

const setCount = vi.fn();
vi.mock('@/lib/cart-context', () => ({
  useCart: () => ({ count: 0, setCount }),
}));

const cart = {
  id: 'cart-1',
  items: [],
  totalQuantity: 3,
  totalPrice: 100,
} as unknown as Cart;

describe('AddToCartButton', () => {
  beforeEach(() => {
    vi.mocked(addToCart).mockReset();
    setCount.mockReset();
  });

  it('вызывает action с productId и выбранным количеством', async () => {
    vi.mocked(addToCart).mockResolvedValue(cart);
    const user = userEvent.setup();
    render(<AddToCartButton productId="p-1" />);

    await user.click(
      screen.getByRole('button', { name: 'Увеличить количество' }),
    );
    await user.click(
      screen.getByRole('button', { name: 'Увеличить количество' }),
    );
    await user.click(screen.getByRole('button', { name: 'В корзину' }));

    await waitFor(() => expect(addToCart).toHaveBeenCalledWith('p-1', 3));
  });

  it('после успеха обновляет бейдж из ответа action', async () => {
    vi.mocked(addToCart).mockResolvedValue(cart);
    const user = userEvent.setup();
    render(<AddToCartButton productId="p-1" />);

    await user.click(screen.getByRole('button', { name: 'В корзину' }));

    await waitFor(() => expect(setCount).toHaveBeenCalledWith(3));
    expect(screen.getByText('Добавлено в корзину')).toBeInTheDocument();
  });

  it('количество не опускается ниже 1', async () => {
    const user = userEvent.setup();
    render(<AddToCartButton productId="p-1" />);

    await user.click(
      screen.getByRole('button', { name: 'Уменьшить количество' }),
    );
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('показывает ошибку, если action упал', async () => {
    vi.mocked(addToCart).mockRejectedValue(new Error('Недостаточно товара'));
    const user = userEvent.setup();
    render(<AddToCartButton productId="p-1" />);

    await user.click(screen.getByRole('button', { name: 'В корзину' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Недостаточно товара',
    );
    expect(setCount).not.toHaveBeenCalled();
  });
});
```

Ключевой приём: **`vi.mock` модуля actions**. Для клиентского компонента action —
просто импортированная async-функция, значит в тесте её можно подменить моком
и проверять вызовы. Сервер не нужен. Здесь уже работает `userEvent` (без fake
timers — debounce-историй нет) и `waitFor`/`findBy*` для асинхронных ожиданий.

Красная фаза → реализация (`src/components/product/add-to-cart-button.tsx`):

```tsx
'use client';

import { useState, useTransition } from 'react';
import { addToCart } from '@/lib/actions/cart';
import { useCart } from '@/lib/cart-context';

export function AddToCartButton({ productId }: { productId: string }) {
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { setCount } = useCart();

  function changeQuantity(delta: number) {
    setQuantity((current) => Math.max(1, current + delta));
    setAdded(false);
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      try {
        const cart = await addToCart(productId, quantity);
        // Обновляем бейдж из ответа action — без повторного fetch.
        setCount(cart.totalQuantity);
        setAdded(true);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : 'Не удалось добавить в корзину',
        );
      }
    });
  }

  const stepperButton =
    'flex h-10 w-10 items-center justify-center rounded-full border border-zinc-300 text-lg transition-colors hover:border-teal-600 disabled:opacity-40';

  return (
    <div className="mt-8">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Уменьшить количество"
            onClick={() => changeQuantity(-1)}
            disabled={isPending || quantity <= 1}
            className={stepperButton}
          >
            −
          </button>
          <span className="w-8 text-center font-medium" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            aria-label="Увеличить количество"
            onClick={() => changeQuantity(1)}
            disabled={isPending}
            className={stepperButton}
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={submit}
          disabled={isPending}
          className="rounded-full bg-teal-600 px-8 py-3 font-medium text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
        >
          {isPending ? 'Добавляем…' : 'В корзину'}
        </button>
      </div>

      {added && !isPending && (
        <p className="mt-3 text-sm font-medium text-teal-700">
          Добавлено в корзину
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
```

### useTransition: зачем он здесь

Можно было бы написать `onClick={async () => { await addToCart(...) }}` и
флажок `loading` в `useState`. `useTransition` делает то же, но правильнее:

- **`isPending` приходит бесплатно** и остаётся `true` на всё время action
  *плюс* последующий перерендер серверных данных (`revalidatePath`) — флажок
  в `useState` погас бы раньше времени.
- Обновления внутри transition **не блокируют** ввод пользователя.

На странице товара заглушку заменяем настоящей кнопкой:

```tsx
<AddToCartButton productId={product.id} />
```

(вызов из **event handler** — потому что нам нужен результат action для
бейджа; второй способ вызова, `<form action={...}>`, увидим в главе 10 —
он выигрывает там, где важна работа без JavaScript).

## Страница корзины

Серверная часть — `src/app/cart/page.tsx`:

```tsx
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
```

И запрос `src/lib/api/carts.ts`:

```ts
import { apiFetch, ApiError } from './client';
import type { Cart } from './types';

export async function getCart(cartId: string): Promise<Cart | null> {
  try {
    // Корзина персональная — только живой запрос, без кэша.
    return await apiFetch<Cart>(`/carts/${cartId}`, { cache: 'no-store' });
  } catch (e) {
    // Протухший cartId в cookie — обычное дело, считаем «корзины нет».
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}
```

Список позиций — клиентский `src/components/cart/cart-items.tsx`. Паттерн тот
же, что у кнопки: сервер отдал `initialCart` пропсом, дальше каждая мутация
вызывает action в `useTransition` и кладёт ответ в локальный state:

```tsx
'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { removeCartItem, updateCartItem } from '@/lib/actions/cart';
import type { Cart } from '@/lib/api/types';
import { useCart } from '@/lib/cart-context';
import { Price } from '@/components/product/price';

export function CartItems({ initialCart }: { initialCart: Cart }) {
  const [cart, setCart] = useState(initialCart);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { setCount } = useCart();

  function apply(action: () => Promise<Cart>) {
    setError(null);
    startTransition(async () => {
      try {
        const next = await action();
        setCart(next);
        setCount(next.totalQuantity);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : 'Не удалось обновить корзину',
        );
      }
    });
  }

  // …разметка: список позиций со степперами и удалением + блок «Итого»
  // (полный код — в web/src/components/cart/cart-items.tsx)
}
```

Каждая позиция: картинка, название-ссылка, цена за штуку, степпер `±`
(`updateCartItem`), сумма строки, «Удалить» (`removeCartItem`). Рядом — блок
«Итого» с `totalQuantity`/`totalPrice` из ответа API (суммы считает сервер,
клиент только показывает) и заглушкой кнопки «Оформить заказ» до главы 10.

Пока `isPending === true`, кнопки заблокированы, а интерфейс ждёт сервер.
Честно, но скучно: пользователь кликнул «+» и смотрит на заблокированный
степпер. В главе 09 это исправит `useOptimistic`.

## Безопасность: action — это публичный эндпоинт

Мысленная модель: каждый export из файла с `'use server'` — это **HTTP-эндпоинт
без авторизации по умолчанию**. Любой может вызвать его curl-ом с любыми
аргументами, минуя ваш UI. Поэтому:

- никогда не доверяйте аргументам action (валидация на сервере обязательна —
  у нас её делает NestJS: `quantity: 1..99` и т.д.);
- права проверяются внутри action (наш `checkout` в главе 10 потребует
  JWT-токен из cookie);
- не кладите в actions «случайные» серверные функции — каждая из них
  становится вызываемой снаружи.

## Проверка

```bash
npm run test   # 10 passed
npm run dev    # товар → «В корзину» → бейдж в шапке обновился;
               # /cart → ± количество, удаление, итого пересчитывается
```

В Network видно: клик по кнопке отправляет POST на текущий URL с заголовком
`Next-Action: <id>` — это и есть вызов action.

## Что мы узнали

- `'use server'` превращает функции в server actions — RPC поверх POST
  с сериализацией аргументов и результата.
- Cookie можно ставить только в action/route handler — не при рендере.
- `useTransition` даёт честный `isPending` на всё время action + ревалидации.
- Action возвращает данные → компонент обновляет UI и бейдж без лишних fetch.
- `revalidatePath` после мутаций — чтобы серверный рендер не отдал старьё.
- В тестах action — это просто mock модуля (`vi.mock`).
- Каждый action — публичный эндпоинт: валидация и права только на сервере.

## Документация

- Server Actions: <https://nextjs.org/docs/app/getting-started/updating-data>
- useTransition: <https://react.dev/reference/react/useTransition>
- revalidatePath: <https://nextjs.org/docs/app/api-reference/functions/revalidatePath>
- Безопасность данных: <https://nextjs.org/docs/app/guides/data-security>
