# Глава 10. Аутентификация и кабинет

## Цель главы

Самая насыщенная глава: вход и регистрация с JWT в httpOnly-cookie, защита
раздела `/account` (proxy + проверка на API), оформление заказа из корзины,
список и детали заказов, форма отзыва. По дороге — `useActionState`,
`useFormStatus`, route groups и цена `cookies()` в layout.

## Модель: JWT в httpOnly-cookie через BFF

NestJS на `POST /auth/login` отдаёт `accessToken` (JWT). Куда его положить
на фронте?

- **localStorage — нет.** Любой XSS (уязвимая зависимость, вставленный скрипт)
  читает localStorage и уносит токен.
- **httpOnly-cookie — да.** JavaScript её не видит в принципе; cookie ездит
  только между браузером и **нашим** Next-сервером, который сам подставляет
  `Authorization: Bearer …` в запросы к NestJS.

Браузер вообще не знает, что существует какой-то токен, — в этом суть BFF.

## Session-хелперы

`src/lib/auth/session.ts` — два вопроса, которые сервер задаёт постоянно:

```ts
import { cookies } from 'next/headers';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { AuthUser } from '@/lib/api/types';

export async function getToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get('token')?.value;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = await getToken();
  if (!token) return null;
  try {
    return await apiFetch<AuthUser>('/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
  } catch (e) {
    // Просроченный или подделанный токен — это «не залогинен», не авария.
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}
```

`getCurrentUser` не верит cookie на слово — токен каждый раз проверяется
запросом к `/auth/me`. Подделанный или истёкший токен превращается в `null`.

## Actions входа и выхода

`src/lib/actions/auth.ts`:

```ts
'use server';

import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { AuthResponse } from '@/lib/api/types';

export interface AuthFormState {
  error: string | null;
}

const TOKEN_COOKIE = {
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 7,
};

// Открытый редирект — классическая дыра: «from» из URL пускаем
// только на собственные внутренние пути.
function safeFrom(value: FormDataEntryValue | null): string | null {
  if (typeof value !== 'string') return null;
  return value.startsWith('/') && !value.startsWith('//') ? value : null;
}

export async function login(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const auth = await apiFetch<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: formData.get('email'),
        password: formData.get('password'),
      }),
    });
    const cookieStore = await cookies();
    cookieStore.set('token', auth.accessToken, TOKEN_COOKIE);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  // redirect бросает исключение — вызывать строго ВНЕ try/catch,
  // иначе сами же его и поймаем.
  redirect(safeFrom(formData.get('from')) ?? '/account/orders');
}

export async function register(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const auth = await apiFetch<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: formData.get('email'),
        password: formData.get('password'),
        name: formData.get('name'),
      }),
    });
    const cookieStore = await cookies();
    cookieStore.set('token', auth.accessToken, TOKEN_COOKIE);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  redirect('/account/orders');
}

export async function logout(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete('token');
  redirect('/');
}
```

Три детали, на которых ловят на собеседованиях:

1. **Сигнатура `(prevState, formData)`** — это контракт `useActionState`
   (ниже). Action получает прошлое состояние формы и `FormData`, возвращает
   новое состояние.
2. **`redirect()` — вне try/catch.** Внутри Next он работает через выброс
   специального исключения; `catch (e)` поймал бы его и «успешный логин»
   превратился бы в загадочную ошибку. Запомните паттерн: try/catch — только
   вокруг await, redirect — после.
3. **`safeFrom`** — параметр `?from=` приходит из URL, то есть от кого угодно.
   Без проверки `startsWith('/')` нас можно было бы использовать как
   трамплин на фишинговый сайт (open redirect).

## Форма: useActionState + useFormStatus

По TDD сначала тест (`src/components/auth/auth-form.test.tsx`): рендер полей
по режиму и показ ошибки от action (мокаем модуль actions, как в главе 08):

```tsx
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
```

Реализация — одна форма на оба режима
(`src/components/auth/auth-form.tsx`, сокращённо):

```tsx
'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { login, register, type AuthFormState } from '@/lib/actions/auth';

const initialState: AuthFormState = { error: null };

// useFormStatus работает только ВНУТРИ <form> — поэтому кнопка
// вынесена в отдельный компонент.
function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="…">
      {pending ? 'Подождите…' : label}
    </button>
  );
}

export function AuthForm({
  mode,
  from,
}: {
  mode: 'login' | 'register';
  from?: string;
}) {
  const action = mode === 'login' ? login : register;
  const [state, formAction] = useActionState(action, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {mode === 'login' && from && (
        <input type="hidden" name="from" value={from} />
      )}
      {mode === 'register' && (/* поле Имя */)}
      {/* поля Email и Пароль с label htmlFor/id */}
      {state.error && <p role="alert">{state.error}</p>}
      <SubmitButton label={mode === 'login' ? 'Войти' : 'Зарегистрироваться'} />
    </form>
  );
}
```

Разбор связки:

- **`useActionState(action, initialState)`** возвращает текущее состояние
  и обёрнутый action для `<form action={…}>`. Ошибка валидации с сервера
  «бесплатно» оказывается в `state.error`. Успешный логин до return не
  доходит — его прерывает redirect.
- **`<form action={…}>` vs onClick из главы 08**: формы работают даже
  **до загрузки JavaScript** (прогрессивное улучшение) — браузер отправит
  обычный POST. Для логина это идеально; для кнопки корзины, которой нужен
  результат в рантайме, — event handler.
- **`useFormStatus`** читает pending из ближайшей родительской формы —
  поэтому `SubmitButton` отдельный компонент. Это удобнее `useTransition`,
  когда форма и так есть.
- **hidden input `from`** — способ протащить данные в FormData без участия
  пользователя.

## Route group (auth)

```
src/app/(auth)/layout.tsx     # узкая центрированная колонка
src/app/(auth)/login/page.tsx     → URL /login
src/app/(auth)/register/page.tsx  → URL /register
```

Скобки в имени папки — **route group**: папка организует файлы и может нести
свой layout, но в URL не попадает. Страница логина читает `searchParams.from`
и передаёт его форме; страница показывает подсказку с демо-доступом.

## Защита /account: proxy + проверка на API

Первый рубеж — `src/proxy.ts` (в Next до 16 файл назывался `middleware.ts`
с export `middleware` — переименование без смены сути):

```ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Оптимистичная защита /account: проверяем только НАЛИЧИЕ cookie,
// не валидность токена. Настоящая проверка — на API (просроченный токен
// получит 401, getCurrentUser() вернёт null, layout кабинета сделает
// redirect). Proxy лишь избавляет анонима от рендера приватной страницы.
export function proxy(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  if (!token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/account/:path*'],
};
```

Proxy выполняется **до** рендера, на каждый запрос из `matcher`. Здесь нельзя
ходить в БД или API (он должен быть мгновенным) — поэтому проверяем только
наличие cookie. Это **UX-защита**, не security: подделать cookie со словом
«вася» может любой. Настоящая проверка — второй рубеж,
`src/app/account/layout.tsx`:

```tsx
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
```

И третий, самый главный рубеж — сам NestJS: каждый приватный эндпоинт требует
валидный Bearer-токен. Даже если оба наших фильтра обойти, API ответит 401.

Проверка proxy курлом:

```bash
$ curl -sI localhost:3000/account/orders | grep -E 'HTTP|location'
HTTP/1.1 307 Temporary Redirect
location: http://localhost:3000/login?from=%2Faccount%2Forders
```

## Checkout: action с редиректом

`src/lib/actions/orders.ts`:

```ts
'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { apiFetch, ApiError } from '@/lib/api/client';
import type { Order } from '@/lib/api/types';

export async function checkout(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;
  const cartId = cookieStore.get('cartId')?.value;

  // Оформление — только для вошедших: после логина вернёмся в корзину.
  if (!token) redirect('/login?from=/cart');
  if (!cartId) redirect('/cart');

  let order: Order;
  let unauthorized = false;
  try {
    order = await apiFetch<Order>('/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ cartId }),
    });
  } catch (e) {
    // redirect нельзя вызывать в catch (он работает через исключение),
    // поэтому только поднимаем флаг.
    if (e instanceof ApiError && e.status === 401) {
      unauthorized = true;
      order = null as never;
    } else {
      throw e;
    }
  }
  if (unauthorized) redirect('/login?from=/cart');

  // API удалил корзину вместе с заказом — чистим и cookie.
  cookieStore.delete('cartId');
  revalidatePath('/cart');
  redirect(`/account/orders/${order.id}`);
}
```

Кнопка — `<form action={checkout}>` с `useFormStatus`
(`src/components/cart/checkout-button.tsx`), она заменила заглушку в блоке
«Итого». Сценарий гостя красивый: «Оформить заказ» → `/login?from=/cart` →
логин → обратно в корзину → «Оформить заказ» → страница заказа.

### Нюанс: бейдж после checkout

После заказа корзина удалена, но redirect из action — **мягкая** навигация:
`CartProvider` не перемонтируется, и бейдж продолжает показывать старое число.
Решение — невидимый клиентский компонент на странице заказа
(`src/components/cart/cart-badge-sync.tsx`), который при монтировании
сверяет бейдж с `/api/cart` (план предлагал жёсткий `setCount(0)`, но
синхронизация с сервером честнее — она корректна на этой странице в любом
сценарии, а не только сразу после checkout):

```tsx
'use client';

import { useEffect } from 'react';
import { useCart } from '@/lib/cart-context';

export function CartBadgeSync() {
  const { setCount } = useCart();

  useEffect(() => {
    let cancelled = false;
    fetch('/api/cart')
      .then((res) => (res.ok ? res.json() : null))
      .then((cart: { totalQuantity: number } | null) => {
        if (!cancelled) setCount(cart?.totalQuantity ?? 0);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [setCount]);

  return null;
}
```

## Заказы: список и детали

`src/lib/api/orders.ts` — приватные запросы с токеном и `no-store`
(правило из главы 05: личное не кэшируем). Страница списка
(`/account/orders`) рисует карточки с датой (`formatDate` через
`Intl.DateTimeFormat('ru-RU')` — добавлен в `lib/format.ts` по TDD вместе
с `formatOrderStatus`), статусом и суммой. Страница `/account/orders/[id]`
показывает позиции заказа и `CartBadgeSync`; чужой или несуществующий заказ
API прячет за 404 → `notFound()` — тот же паттерн, что у товара в главе 04.

## Отзывы: action с bind

Action с «лишним» первым аргументом
(`src/lib/actions/reviews.ts`, сокращённо):

```ts
export async function addReview(
  slug: string,                // фиксируется через bind
  _prev: ReviewFormState,      // дальше — обычная пара useActionState
  formData: FormData,
): Promise<ReviewFormState> {
  const token = /* из cookies */;
  if (!token) return { error: 'Войдите, чтобы оставить отзыв', success: false };
  try {
    await apiFetch(`/products/${slug}/reviews`, { /* POST с Bearer */ });
  } catch (e) { /* ApiError -> { error } */ }

  updateTag(`product-${slug}`);
  revalidatePath(`/products/${slug}`);
  return { error: null, success: true };
}
```

В форме (`src/components/reviews/review-form.tsx`):

```tsx
const [state, formAction] = useActionState(
  addReview.bind(null, slug),  // bind фиксирует slug первым аргументом
  initialState,
);
```

`bind` — стандартный способ передать в action данные, которых нет в полях
формы. Альтернатива — hidden input, но bind типобезопаснее.

Сюрприз Next 16 при сборке: старый добрый `revalidateTag(tag)` с одним
аргументом **задепрекейчен** — типы требуют второй аргумент-профиль
(`revalidateTag(tag, 'max')` — мягкий stale-while-revalidate). А для нашего
случая «автор должен увидеть свой отзыв немедленно» появилась отдельная
функция **`updateTag`** — она сбрасывает кэш тега сразу и предназначена ровно
для read-your-own-writes из server actions. Используем её.

На странице товара форма показывается только вошедшим
(`getCurrentUser()` → иначе ссылка «Войдите, чтобы оставить отзыв»), а Header
теперь показывает имя пользователя и кнопку «Выйти» —
`<form action={logout}>` прямо в серверном компоненте.

## Цена cookies(): всё приложение стало динамическим

Header читает `getCurrentUser()` → `cookies()`, а Header живёт в корневом
layout. Сравните вывод `npm run build`:

**До** (глава 06): `○ /_not-found`, остальное ƒ из-за no-store.

**После**:

```
Route (app)
┌ ƒ /
├ ƒ /_not-found
├ ƒ /account/orders
├ ƒ /account/orders/[id]
├ ƒ /api/cart
├ ƒ /cart
├ ƒ /login
├ ƒ /products
├ ƒ /products/[slug]
└ ƒ /register

ƒ Proxy (Middleware)
```

**Всё** приложение — server-rendered on demand, даже страница 404. Это
осознанный размен: шапка знает пользователя на каждой странице — значит,
каждая страница читает cookie — значит, статики больше нет. Для магазина
с живой корзиной это нормально (большинство страниц и так были динамическими),
но решение надо принимать понимая цену. Альтернативы, если статика важна:
выносить персональное в клиентские компоненты (как наш CartBadge) или
экспериментальный PPR (Partial Prerendering) — статичная оболочка
с динамическими дырками.

## Проверка

```bash
npm run test    # 16 passed
npm run dev
```

Руками: «Оформить заказ» гостем → логин с `from` → корзина → заказ создан,
бейдж обнулился, заказ в кабинете; «Выйти» → шапка снова «Войти»; отзыв
на товаре — рейтинг обновился сразу.

## Что мы узнали

- JWT живёт в httpOnly-cookie; браузерный JS его не видит, Bearer подставляет
  Next-сервер.
- `useActionState` — состояние формы из action; `useFormStatus` — pending
  внутри `<form>`; ошибки возвращаем значением, redirect — исключением
  (и потому вне try/catch).
- Route group `(скобки)` — папка-организатор с layout, невидимая в URL.
- Защита в три рубежа: proxy (наличие cookie, UX), layout (валидность токена),
  API (истина в последней инстанции).
- `from`-параметр валидируем от open redirect; bind фиксирует аргументы action.
- Next 16: `revalidateTag` требует профиль, для read-your-own-writes есть
  `updateTag`.
- `cookies()` в layout/Header = всё приложение динамическое — цена, которую
  надо платить осознанно.

## Документация

- Аутентификация: <https://nextjs.org/docs/app/guides/authentication>
- useActionState: <https://react.dev/reference/react/useActionState>
- useFormStatus: <https://react.dev/reference/react-dom/hooks/useFormStatus>
- proxy.ts: <https://nextjs.org/docs/app/api-reference/file-conventions/proxy>
- Route groups: <https://nextjs.org/docs/app/api-reference/file-conventions/route-groups>
- updateTag: <https://nextjs.org/docs/app/api-reference/functions/updateTag>
