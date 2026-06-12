# TechShop API

REST API учебного магазина TechShop: NestJS 11 + Prisma (SQLite) +
`@itgorillaz/configify`. JWT-аутентификация, цены хранятся в копейках
(integer). Полная таблица эндпоинтов — в
[docs/00-obzor-proekta-i-api.md](../docs/00-obzor-proekta-i-api.md).

## Запуск

```bash
cp .env.example .env
npm install
npx prisma migrate dev   # создаёт SQLite-базу и применяет миграции
npx prisma db seed       # демо-данные: товары, категории, пользователи
npm run start:dev        # http://localhost:3001
```

Docker-вариант (вместе с фронтендом) описан в корневом
[README](../README.md).

## Тесты и качество

```bash
npm run test:e2e   # e2e-тесты (supertest, отдельная prisma/test.db)
npm run lint       # ESLint (--fix)
npm run format     # Prettier
```

Юнит-тестов в проекте нет — поведение API покрыто e2e-тестами
(`test/*.e2e-spec.ts`), поэтому `npm run test` завершается
с «No tests found».

## Структура

- `src/<домен>/` — feature-модули: `auth`, `products`, `categories`,
  `carts`, `orders`, `reviews` (`GET /health` — в `app.controller.ts`)
- `src/prisma/` — глобальный `PrismaModule` с единственным `PrismaService`
- `src/app.configuration.ts` — типизированная конфигурация (configify),
  валидируется при старте
- `prisma/` — схема, миграции и сидер (`node --experimental-strip-types`)

## Известные ограничения

- Поиск по каталогу регистрозависим для кириллицы (SQLite `LIKE`
  сворачивает регистр только для ASCII) — подробнее в корневом
  [README](../README.md#известные-ограничения).
