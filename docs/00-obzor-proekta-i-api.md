# Глава 00. Обзор проекта и API

## Цель главы

Понять, **что** мы строим и **с чем** будем работать: устройство учебного магазина
TechShop, архитектура «Next.js BFF ↔ NestJS API», запуск готового API и его полный
контракт. Кода в этой главе нет — это карта местности перед дорогой.

## Что мы строим

TechShop — мини-магазин электроники. К концу учебника у него будут:

| Раздел | URL | Что умеет |
|---|---|---|
| Главная | `/` | категории и новинки |
| Каталог | `/products` | поиск, фильтр по категории, сортировка, пагинация |
| Товар | `/products/[slug]` | галерея, цена, отзывы (стримятся), кнопка «В корзину» |
| Quick view | модалка поверх каталога | карточка товара без ухода со страницы |
| Корзина | `/cart` | изменение количества, optimistic-обновления, оформление |
| Вход/регистрация | `/login`, `/register` | JWT-аутентификация |
| Кабинет | `/account/orders` | список и детали заказов (только для вошедших) |

Бэкенд уже готов — это NestJS-приложение в `api/` (его разработка — отдельная
история; в этом учебнике API используется как «чёрный ящик»). Мы пишем только
фронтенд в `web/` на Next.js (App Router).

## Архитектура: BFF-паттерн

```
Браузер ──────────────► Next.js (web, :3000) ──────────► NestJS API (api, :3001)
         HTML, RSC,        Server Components,               REST + JWT
         fetch /api/cart   Server Actions,
                           route handler /api/cart
```

Ключевое решение: **браузер никогда не обращается к NestJS напрямую**. Все данные
проходят через серверную часть Next.js — это называется BFF (Backend for Frontend):

- **Server Components** запрашивают каталог, товар, корзину, заказы при рендере
  страницы на сервере;
- **Server Actions** выполняют мутации (добавить в корзину, войти, оформить заказ);
- единственный **route handler** `/api/cart` отдаёт значок корзины клиентскому
  компоненту в шапке.

Что это даёт:

1. **JWT-токен живёт в httpOnly-cookie** и недоступен JavaScript в браузере —
   XSS-устойчивее, чем localStorage.
2. В браузер не утекают URL внутреннего API, и не нужен CORS.
3. Серверный кэш Next.js (ISR, теги) работает «бесплатно» поверх наших fetch-ов.

## Как запустить API

Вариант с Docker (из корня репозитория):

```bash
docker compose up --build -d        # API на http://localhost:3001
docker compose exec api npx prisma db seed
curl http://localhost:3001/products | head -c 300
```

Локально, без Docker:

```bash
cd api
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run start:dev                   # http://localhost:3001
```

Сидер наполняет SQLite-базу демо-данными: **6 категорий** (Ноутбуки, Смартфоны,
Наушники, Клавиатуры, Мыши, Мониторы) **× 4 товара = 24 товара**, два пользователя
и несколько отзывов. Демо-доступ:

- `demo@techshop.dev` / `Password123`
- `anna@techshop.dev` / `Password123`

Картинки товаров — заглушки с `picsum.photos` (стабильные по seed-параметру).

## Контракт API

Полная таблица эндпоинтов. «Bearer» означает заголовок
`Authorization: Bearer <accessToken>`.

| Эндпоинт | Auth | Тело / query | Ответ |
|---|---|---|---|
| `GET /health` | — | — | `{ status: 'ok' }` |
| `POST /auth/register` | — | `{ email, password, name }` | `201 { accessToken, user: { id, email, name } }`; `409` если email занят |
| `POST /auth/login` | — | `{ email, password }` | `200 { accessToken, user }`; `401` при неверных данных |
| `GET /auth/me` | Bearer | — | `{ id, email, name }` |
| `GET /categories` | — | — | `[{ id, name, slug }]` (по имени, asc) |
| `GET /products` | — | query: `search?`, `category?` (slug), `sort?` (`newest`\|`price_asc`\|`price_desc`), `page?=1`, `limit?=12` (max 48) | `{ items: Product[], total, page, limit, pages }` |
| `GET /products/:slug` | — | — | `Product & { category, rating: { average, count } }`; `404` |
| `GET /products/:slug/reviews` | — | — | `[{ id, rating, text, createdAt, user: { id, name } }]` (новые сверху) |
| `POST /products/:slug/reviews` | Bearer | `{ rating: 1..5, text }` | `201 Review` |
| `POST /carts` | — | — | `201 Cart` (пустая) |
| `GET /carts/:id` | — | — | `Cart`; `404` |
| `POST /carts/:id/items` | — | `{ productId, quantity: 1..99 }` | `Cart` (повтор того же товара — инкремент количества) |
| `PATCH /carts/:id/items/:itemId` | — | `{ quantity: 1..99 }` | `Cart`; `404` если item не в этой корзине |
| `DELETE /carts/:id/items/:itemId` | — | — | `Cart` |
| `POST /orders` | Bearer | `{ cartId }` | `201 Order`; корзина удаляется; `400` если пуста; `404` если корзины нет |
| `GET /orders` | Bearer | — | `Order[]` текущего пользователя (новые сверху) |
| `GET /orders/:id` | Bearer | — | `Order`; `404` если чужой или не существует |

Форма `Product`:

```json
{
  "id": "…", "slug": "aerobook-14", "title": "AeroBook 14",
  "description": "…", "price": 8990000, "imageUrl": "https://picsum.photos/…",
  "stock": 12, "categoryId": "…", "createdAt": "2026-06-12T…"
}
```

Форма `Cart` (API сам считает итоги):

```json
{
  "id": "…",
  "items": [{ "id": "…", "quantity": 2, "productId": "…", "product": { … } }],
  "totalQuantity": 2,
  "totalPrice": 17980000
}
```

Ошибки приходят в стандартном формате NestJS — `message` может быть строкой или
массивом строк (от валидации):

```json
{ "statusCode": 400, "message": ["quantity must not be greater than 99"], "error": "Bad Request" }
```

## Две важные договорённости

**Цены — в копейках.** API везде отдаёт и принимает целые числа: `8990000` — это
89 900 ₽. Дробная арифметика с деньгами во float — источник ошибок округления,
поэтому деньги хранятся в наименьшей единице, а в рубли превращаются только при
отображении. На фронте этим займётся единственная функция `formatPrice()` (глава 01).

**Отзывы отдаются с задержкой.** Эндпоинт `GET /products/:slug/reviews` искусственно
тормозит на `REVIEWS_DELAY_MS=800` миллисекунд. Это сделано специально: на странице
товара мы увидим стриминг и `<Suspense>` своими глазами (глава 06), а не на словах.

## Что мы узнали

- TechShop — магазин из семи разделов; бэкенд готов, пишем только `web/`.
- BFF-паттерн: браузер общается только с Next.js, JWT живёт в httpOnly-cookie.
- Как поднять API и засеять демо-данные; демо-логины для проверки руками.
- Полный контракт API, формат ошибок NestJS, цены в копейках, задержка отзывов.

## Документация

- App Router: <https://nextjs.org/docs/app>
- Backend for Frontend в Next.js: <https://nextjs.org/docs/app/guides/backend-for-frontend>
- NestJS (для любопытных): <https://docs.nestjs.com>
