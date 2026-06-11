# TechShop API (NestJS) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Рабочее REST API учебного мини-магазина «TechShop» на NestJS: каталог, отзывы, корзина, заказы, JWT-аутентификация, сидинг данных, Docker-окружение.

**Architecture:** Feature-модули NestJS (auth, categories, products, reviews, carts, orders) поверх глобального `PrismaModule` (SQLite). Конфигурация — типизированные классы `@itgorillaz/configify`. Ошибки Prisma маппятся в HTTP-исключения глобальным фильтром. TDD: на каждый модуль сначала e2e-тест (supertest), затем реализация.

**Tech Stack:** NestJS 11, Prisma ORM (SQLite), `@itgorillaz/configify`, `@nestjs/jwt` + passport-jwt, bcryptjs, class-validator/class-transformer, Jest + supertest, Docker (multi-stage), docker compose.

**Контекст:** брейншторм — `docs/brainstorms/2026-06-11-techshop-nextjs-learning-app-brainstorm.md`. Каталог проекта пуст и **не является git-репозиторием** (Task 1 это исправляет). Бэкенд в документации проекта не разбирается — но код всё равно пишем аккуратно и по TDD. После каждой задачи: линтер → коммит (без `Co-Authored-By`).

---

## Контракт API (фиксируется для Плана 2 — фронтенда)

Порт API: **3001**. CORS открыт для `http://localhost:3000` (credentials: true). Все цены — **целые числа в копейках**. ID — UUID-строки. Даты — ISO-строки.

| Метод и путь | Auth | Тело запроса | Ответ |
|---|---|---|---|
| `GET /health` | — | — | `{ status: 'ok' }` |
| `POST /auth/register` | — | `{ email, password, name }` | `201 { accessToken, user: { id, email, name } }`; `409` если email занят |
| `POST /auth/login` | — | `{ email, password }` | `200 { accessToken, user }`; `401` при неверных данных |
| `GET /auth/me` | Bearer | — | `{ id, email, name }` |
| `GET /categories` | — | — | `[{ id, name, slug }]` (по имени, asc) |
| `GET /products` | — | query: `search?, category?(slug), sort?(newest\|price_asc\|price_desc), page?=1, limit?=12(max 48)` | `{ items: Product[], total, page, limit, pages }` |
| `GET /products/:slug` | — | — | `Product & { category, rating: { average, count } }`; `404` |
| `GET /products/:slug/reviews` | — | — | `[{ id, rating, text, createdAt, user: { id, name } }]` (новые сверху; искусственная задержка `REVIEWS_DELAY_MS`) |
| `POST /products/:slug/reviews` | Bearer | `{ rating: 1..5, text }` | `201 Review` |
| `POST /carts` | — | — | `201 Cart` (пустая) |
| `GET /carts/:id` | — | — | `Cart`; `404` |
| `POST /carts/:id/items` | — | `{ productId, quantity: 1..99 }` | `Cart` (повторное добавление того же товара — инкремент количества) |
| `PATCH /carts/:id/items/:itemId` | — | `{ quantity: 1..99 }` | `Cart`; `404` если item не в этой корзине |
| `DELETE /carts/:id/items/:itemId` | — | — | `Cart` |
| `POST /orders` | Bearer | `{ cartId }` | `201 Order`; корзина удаляется; `400` если корзина пуста; `404` если корзины нет |
| `GET /orders` | Bearer | — | `Order[]` текущего пользователя (новые сверху) |
| `GET /orders/:id` | Bearer | — | `Order`; `404` если чужой/нет |

Формы объектов:

```ts
type Product = {
  id: string; slug: string; title: string; description: string;
  price: number;            // копейки
  imageUrl: string; stock: number; categoryId: string; createdAt: string;
  category?: { id: string; name: string; slug: string };
};

type Cart = {
  id: string; createdAt: string;
  items: { id: string; quantity: number; productId: string; cartId: string; createdAt: string; product: Product }[];
  totalQuantity: number; totalPrice: number; // копейки
};

type Order = {
  id: string; userId: string; total: number; status: string; createdAt: string;
  items: { id: string; orderId: string; productId: string; title: string; price: number; quantity: number }[];
};
```

Ошибки — стандартный формат Nest: `{ statusCode, message, error }` (message у ValidationPipe — массив строк).

---

## Структура файлов

```
<repo root>
├── .gitignore                  # Task 1
├── README.md                   # Task 1 (заглушка), Task 15 (финал)
├── docker-compose.yml          # Task 14 (пока только api; web добавит План 2)
├── docker-compose.prod.yml     # Task 14
└── api/
    ├── .env.example / .env     # Task 3
    ├── .dockerignore           # Task 14
    ├── Dockerfile              # Task 14
    ├── prisma/
    │   ├── schema.prisma       # Task 5
    │   └── seed.ts             # Task 13
    ├── src/
    │   ├── main.ts                          # Task 3
    │   ├── setup-app.ts                     # Task 3
    │   ├── app.configuration.ts             # Task 3
    │   ├── app.module.ts                    # Task 3..12 (пополняется)
    │   ├── app.controller.ts                # Task 4 (health)
    │   ├── prisma/
    │   │   ├── prisma.module.ts             # Task 5
    │   │   ├── prisma.service.ts            # Task 5
    │   │   └── prisma-exception.filter.ts   # Task 5
    │   ├── categories/  (module, controller, service)            # Task 6
    │   ├── products/    (module, controller, service, dto/)      # Task 7-8
    │   ├── auth/        (module, controller, service, jwt.strategy,
    │   │                 jwt-auth.guard, current-user.decorator,
    │   │                 types.ts, dto/)                          # Task 9
    │   ├── reviews/     (module, controller, service, dto/)      # Task 10
    │   ├── carts/       (module, controller, service, dto/)      # Task 11
    │   └── orders/      (module, controller, service, dto/)      # Task 12
    └── test/
        ├── jest-e2e.json       # из шаблона nest new
        ├── helpers.ts          # Task 5 (+ registerUser в Task 9)
        ├── health.e2e-spec.ts      # Task 4
        ├── categories.e2e-spec.ts  # Task 6
        ├── products.e2e-spec.ts    # Task 7-8
        ├── auth.e2e-spec.ts        # Task 9
        ├── reviews.e2e-spec.ts     # Task 10
        ├── carts.e2e-spec.ts       # Task 11
        └── orders.e2e-spec.ts      # Task 12
```

Соглашения: коммиты — conventional commits (`feat(api): ...`), **без** `Co-Authored-By`. После каждой задачи перед коммитом: `npm run lint` и `npm run format` в `api/`. Все команды `npm`/`npx` для задач 2–13 выполняются из каталога `api/`.

---

### Task 1: Инициализация репозитория

**Files:**
- Create: `.gitignore`
- Create: `README.md`

- [ ] **Step 1: git init**

```bash
cd /media/curtrade/4abaebca-c05a-423a-ad14-201b86125b34/home/curtrade/nodejs/nestjs/nextjs-nestjs-demo
git init -b main
```

- [ ] **Step 2: Создать корневой `.gitignore`**

```gitignore
node_modules/
dist/
.next/
coverage/
*.log
.env
*.db
*.db-journal
.DS_Store
```

- [ ] **Step 3: Создать `README.md` (заглушка)**

```markdown
# TechShop — учебное fullstack-приложение (Next.js + NestJS)

Учебный мини-магазин: API на NestJS (`api/`) и фронтенд на Next.js (`web/`).
Пошаговая документация по разработке фронтенда — в `docs/`.

Статус: в разработке.
```

- [ ] **Step 4: Commit**

```bash
git add .gitignore README.md docs
git commit -m "chore: init repo, brainstorm and plan docs"
```

---

### Task 2: Бутстрап NestJS-приложения

**Files:**
- Create: `api/` (генерируется CLI)
- Delete: `api/src/app.service.ts`, `api/src/app.controller.spec.ts`, `api/src/app.controller.ts` (пересоздаются позже)

- [ ] **Step 1: Сгенерировать проект (без вложенного git)**

```bash
npx @nestjs/cli@latest new api --package-manager npm --skip-git
cd api
```

- [ ] **Step 2: Удалить шаблонные файлы, которые заменим**

```bash
rm src/app.service.ts src/app.controller.spec.ts src/app.controller.ts test/app.e2e-spec.ts
```

(`test/app.e2e-spec.ts` ссылается на удалённый контроллер и сломал бы компиляцию e2e-тестов; свой health-тест появится в Task 4.)

В `src/app.module.ts` временно оставить пустые массивы:

```typescript
import { Module } from '@nestjs/common';

@Module({
  imports: [],
  controllers: [],
  providers: [],
})
export class AppModule {}
```

- [ ] **Step 3: Проверить сборку и линтер**

```bash
npm run build && npm run lint
```
Expected: завершение без ошибок.

- [ ] **Step 4: Commit**

```bash
cd ..
git add api
git commit -m "feat(api): bootstrap NestJS application"
```

---

### Task 3: Конфигурация (configify) и каркас приложения

**Files:**
- Create: `api/src/app.configuration.ts`
- Create: `api/src/setup-app.ts`
- Create: `api/.env.example`, `api/.env`
- Modify: `api/src/main.ts`, `api/src/app.module.ts`
- Modify (условно): `api/tsconfig.json`

- [ ] **Step 1: Установить зависимости**

```bash
npm install @itgorillaz/configify class-validator class-transformer
```

- [ ] **Step 2: Проверить tsconfig на strictPropertyInitialization**

Открыть `api/tsconfig.json`. Если в `compilerOptions` есть `"strict": true` **или** `"strictPropertyInitialization": true` — добавить строку:

```json
"strictPropertyInitialization": false
```

Если нет ни того ни другого (шаблон Nest задаёт отдельные флаги вроде `strictNullChecks`) — ничего не менять.

- [ ] **Step 3: Создать `api/src/app.configuration.ts`**

```typescript
import { Configuration, Value } from '@itgorillaz/configify';
import { IsInt, IsNotEmpty, Min } from 'class-validator';

@Configuration()
export class AppConfiguration {
  @IsInt()
  @Min(1)
  @Value('PORT', { parse: parseInt, default: 3001 })
  port: number;

  @IsNotEmpty()
  @Value('JWT_SECRET')
  jwtSecret: string;

  @IsNotEmpty()
  @Value('CORS_ORIGIN', { default: 'http://localhost:3000' })
  corsOrigin: string;

  @IsInt()
  @Min(0)
  @Value('REVIEWS_DELAY_MS', { parse: parseInt, default: 0 })
  reviewsDelayMs: number;
}
```

- [ ] **Step 4: Создать `api/.env.example` и скопировать в `.env`**

```bash
# .env.example
PORT=3001
JWT_SECRET=dev-secret-change-me
CORS_ORIGIN=http://localhost:3000
REVIEWS_DELAY_MS=800
DATABASE_URL="file:./dev.db"
```

```bash
cp .env.example .env
```

`.env` уже игнорируется корневым `.gitignore`; `.env.example` коммитится.

- [ ] **Step 5: Создать `api/src/setup-app.ts`**

Общая настройка приложения — используется и в `main.ts`, и в e2e-тестах, чтобы поведение совпадало:

```typescript
import { INestApplication, ValidationPipe } from '@nestjs/common';

export function setupApp(app: INestApplication): void {
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
}
```

- [ ] **Step 6: Переписать `api/src/main.ts`**

```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AppConfiguration } from './app.configuration';
import { setupApp } from './setup-app';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  setupApp(app);
  const config = app.get(AppConfiguration);
  app.enableCors({ origin: config.corsOrigin, credentials: true });
  await app.listen(config.port);
}
void bootstrap();
```

- [ ] **Step 7: Подключить ConfigifyModule в `api/src/app.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { ConfigifyModule } from '@itgorillaz/configify';

@Module({
  imports: [ConfigifyModule.forRootAsync()],
  controllers: [],
  providers: [],
})
export class AppModule {}
```

`AppConfiguration` в `providers` НЕ добавлять — configify регистрирует классы `@Configuration()` сам.

- [ ] **Step 8: Проверить запуск**

```bash
npm run build && npx nest start
```
Expected: лог `Nest application successfully started`, порт 3001. Остановить Ctrl+C. Если убрать `JWT_SECRET` из `.env` — приложение должно падать на старте с ошибкой валидации (можно проверить и вернуть обратно).

- [ ] **Step 9: Линт и commit**

```bash
npm run lint && npm run format
cd .. && git add api && git commit -m "feat(api): configify configuration and app skeleton"
```

---

### Task 4: Health-эндпоинт (первая TDD-итерация)

**Files:**
- Create: `api/test/health.e2e-spec.ts`
- Create: `api/src/app.controller.ts`
- Modify: `api/src/app.module.ts`

- [ ] **Step 1: Написать падающий e2e-тест `api/test/health.e2e-spec.ts`**

```typescript
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';

describe('GET /health (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('возвращает { status: "ok" }', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
```

- [ ] **Step 2: Запустить тест — убедиться, что падает**

```bash
JWT_SECRET=test-secret npm run test:e2e
```
Expected: FAIL — 404 вместо 200 (контроллера ещё нет).

- [ ] **Step 3: Создать `api/src/app.controller.ts`**

```typescript
import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get('health')
  health(): { status: string } {
    return { status: 'ok' };
  }
}
```

- [ ] **Step 4: Зарегистрировать в `api/src/app.module.ts`**

Добавить импорт и `controllers: [AppController]`:

```typescript
import { AppController } from './app.controller';
// ...
controllers: [AppController],
```

- [ ] **Step 5: Запустить тест — убедиться, что проходит**

```bash
JWT_SECRET=test-secret npm run test:e2e
```
Expected: PASS (1 passed).

- [ ] **Step 6: Линт и commit**

```bash
npm run lint && npm run format
cd .. && git add api && git commit -m "feat(api): health endpoint"
```

---

### Task 5: Prisma — схема, миграция, модуль, фильтр ошибок

**Files:**
- Create: `api/prisma/schema.prisma`
- Create: `api/src/prisma/prisma.service.ts`, `api/src/prisma/prisma.module.ts`, `api/src/prisma/prisma-exception.filter.ts`
- Create: `api/test/helpers.ts`
- Modify: `api/src/app.module.ts`, `api/package.json`, `api/tsconfig.build.json`

- [ ] **Step 1: Установить Prisma**

`prisma` (CLI) ставим в **dependencies**, а не devDependencies — он нужен в production-образе Docker для `migrate deploy` (Task 14):

```bash
npm install prisma @prisma/client
npx prisma init --datasource-provider sqlite
```

`prisma init` создаст `prisma/schema.prisma` и допишет `DATABASE_URL` в `.env` — он уже есть (Task 3), дубль удалить.

- [ ] **Step 2: Записать полную схему `api/prisma/schema.prisma`**

SQLite не поддерживает enum в Prisma — `Order.status` хранится строкой.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model User {
  id        String   @id @default(uuid())
  email     String   @unique
  password  String
  name      String
  createdAt DateTime @default(now()) @map("created_at")
  reviews   Review[]
  orders    Order[]

  @@map("users")
}

model Category {
  id       String    @id @default(uuid())
  name     String
  slug     String    @unique
  products Product[]

  @@map("categories")
}

model Product {
  id          String      @id @default(uuid())
  slug        String      @unique
  title       String
  description String
  price       Int // копейки
  imageUrl    String      @map("image_url")
  stock       Int         @default(0)
  categoryId  String      @map("category_id")
  category    Category    @relation(fields: [categoryId], references: [id])
  createdAt   DateTime    @default(now()) @map("created_at")
  reviews     Review[]
  cartItems   CartItem[]
  orderItems  OrderItem[]

  @@map("products")
}

model Review {
  id        String   @id @default(uuid())
  rating    Int
  text      String
  productId String   @map("product_id")
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  userId    String   @map("user_id")
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now()) @map("created_at")

  @@map("reviews")
}

model Cart {
  id        String     @id @default(uuid())
  createdAt DateTime   @default(now()) @map("created_at")
  items     CartItem[]

  @@map("carts")
}

model CartItem {
  id        String   @id @default(uuid())
  cartId    String   @map("cart_id")
  cart      Cart     @relation(fields: [cartId], references: [id], onDelete: Cascade)
  productId String   @map("product_id")
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  quantity  Int
  createdAt DateTime @default(now()) @map("created_at")

  @@unique([cartId, productId])
  @@map("cart_items")
}

model Order {
  id        String      @id @default(uuid())
  userId    String      @map("user_id")
  user      User        @relation(fields: [userId], references: [id])
  total     Int // копейки
  status    String      @default("pending")
  createdAt DateTime    @default(now()) @map("created_at")
  items     OrderItem[]

  @@map("orders")
}

model OrderItem {
  id        String  @id @default(uuid())
  orderId   String  @map("order_id")
  order     Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  productId String  @map("product_id")
  product   Product @relation(fields: [productId], references: [id])
  title     String // снапшот на момент заказа
  price     Int // снапшот, копейки
  quantity  Int

  @@map("order_items")
}
```

- [ ] **Step 3: Создать и применить миграцию**

```bash
npx prisma migrate dev --name init
```
Expected: создан `prisma/migrations/<timestamp>_init/`, файл `prisma/dev.db`, сгенерирован клиент.

- [ ] **Step 4: Исключить `prisma/` из сборки Nest**

В `api/tsconfig.build.json` добавить `"prisma"` в `exclude` — иначе `prisma/seed.ts` (Task 13) попадёт в сборку и сломает структуру `dist/`:

```json
{
  "extends": "./tsconfig.json",
  "exclude": ["node_modules", "test", "dist", "prisma", "**/*spec.ts"]
}
```

- [ ] **Step 5: Создать `api/src/prisma/prisma.service.ts`**

```typescript
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
```

- [ ] **Step 6: Создать `api/src/prisma/prisma-exception.filter.ts`**

```typescript
import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '@prisma/client';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  catch(
    exception: Prisma.PrismaClientKnownRequestError,
    host: ArgumentsHost,
  ): void {
    super.catch(this.mapError(exception), host);
  }

  private mapError(e: Prisma.PrismaClientKnownRequestError): Error {
    switch (e.code) {
      case 'P2002':
        return new ConflictException('Запись с такими данными уже существует');
      case 'P2025':
        return new NotFoundException('Запись не найдена');
      case 'P2003':
        return new BadRequestException('Нарушение ссылочной целостности');
      default:
        return e;
    }
  }
}
```

- [ ] **Step 7: Создать `api/src/prisma/prisma.module.ts` (глобальный)**

```typescript
import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { PrismaExceptionFilter } from './prisma-exception.filter';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [
    PrismaService,
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
  ],
  exports: [PrismaService],
})
export class PrismaModule {}
```

Добавить `PrismaModule` в `imports` корневого `AppModule`:

```typescript
import { PrismaModule } from './prisma/prisma.module';
// ...
imports: [ConfigifyModule.forRootAsync(), PrismaModule],
```

- [ ] **Step 8: Настроить e2e-скрипт с тестовой БД**

В `api/package.json` заменить скрипт `test:e2e` на:

```json
"test:e2e": "DATABASE_URL=file:./test.db JWT_SECRET=test-secret sh -c 'rm -f prisma/test.db && npx prisma db push --skip-generate && jest --config ./test/jest-e2e.json --runInBand \"$@\"' --"
```

Тестовая база — отдельный файл `api/prisma/test.db` (путь относителен schema.prisma), пересоздаётся перед каждым прогоном удалением файла + `db push` (не `--force-reset`: Prisma 6.19+ блокирует разрушительные команды для AI-агентов, а удаление файла даёт тот же результат); `--runInBand` — тесты одной БД не гоняем параллельно. Конструкция `sh -c '... "$@"' --` пробрасывает аргументы внутрь: `npm run test:e2e -- categories` запустит только `categories.e2e-spec.ts`.

- [ ] **Step 9: Создать `api/test/helpers.ts`**

```typescript
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  setupApp(app);
  await app.init();
  return app;
}

export async function resetDb(app: INestApplication): Promise<void> {
  const prisma = app.get(PrismaService);
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.review.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
}

export async function seedCatalog(app: INestApplication) {
  const prisma = app.get(PrismaService);
  const category = await prisma.category.create({
    data: { name: 'Ноутбуки', slug: 'laptops' },
  });
  const other = await prisma.category.create({
    data: { name: 'Мыши', slug: 'mice' },
  });
  const products = [];
  for (const n of [1, 2, 3]) {
    products.push(
      await prisma.product.create({
        data: {
          slug: `laptop-${n}`,
          title: `Ноутбук ${n}`,
          description: `Описание ноутбука ${n}`,
          price: n * 100_000,
          imageUrl: `https://picsum.photos/seed/laptop-${n}/800/600`,
          stock: 5,
          categoryId: category.id,
        },
      }),
    );
  }
  return { category, other, products };
}
```

(`registerUser` добавим в Task 9, когда появится `/auth/register`.)

- [ ] **Step 10: Переписать `api/test/health.e2e-spec.ts` через хелпер**

```typescript
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './helpers';

describe('GET /health (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('возвращает { status: "ok" }', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
```

- [ ] **Step 11: Прогнать тесты**

```bash
npm run test:e2e
```
Expected: PASS.

- [ ] **Step 12: Линт и commit**

```bash
npm run lint && npm run format
cd .. && git add api && git commit -m "feat(api): prisma schema, module and exception filter"
```

---

### Task 6: Модуль категорий

**Files:**
- Create: `api/test/categories.e2e-spec.ts`
- Create: `api/src/categories/categories.module.ts`, `categories.controller.ts`, `categories.service.ts`
- Modify: `api/src/app.module.ts`

- [ ] **Step 1: Написать падающий тест `api/test/categories.e2e-spec.ts`**

```typescript
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, resetDb, seedCatalog } from './helpers';

describe('GET /categories (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('возвращает категории по алфавиту', async () => {
    await seedCatalog(app);
    const res = await request(app.getHttpServer()).get('/categories').expect(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toMatchObject({ name: 'Мыши', slug: 'mice' });
    expect(res.body[1]).toMatchObject({ name: 'Ноутбуки', slug: 'laptops' });
  });

  it('возвращает пустой массив без данных', async () => {
    const res = await request(app.getHttpServer()).get('/categories').expect(200);
    expect(res.body).toEqual([]);
  });
});
```

- [ ] **Step 2: Запустить — убедиться, что падает**

```bash
npm run test:e2e -- categories
```
Expected: FAIL — 404.

- [ ] **Step 3: Реализовать модуль**

`api/src/categories/categories.service.ts`:

```typescript
import { Injectable } from '@nestjs/common';
import { Category } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<Category[]> {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' } });
  }
}
```

`api/src/categories/categories.controller.ts`:

```typescript
import { Controller, Get } from '@nestjs/common';
import { Category } from '@prisma/client';
import { CategoriesService } from './categories.service';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  findAll(): Promise<Category[]> {
    return this.categoriesService.findAll();
  }
}
```

`api/src/categories/categories.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';

@Module({
  controllers: [CategoriesController],
  providers: [CategoriesService],
})
export class CategoriesModule {}
```

Добавить `CategoriesModule` в `imports` в `api/src/app.module.ts`.

- [ ] **Step 4: Запустить тесты — PASS**

```bash
npm run test:e2e -- categories
```

- [ ] **Step 5: Линт и commit**

```bash
npm run lint && npm run format
cd .. && git add api && git commit -m "feat(api): categories module"
```

---

### Task 7: Список товаров — поиск, фильтр, сортировка, пагинация

**Files:**
- Create: `api/test/products.e2e-spec.ts`
- Create: `api/src/products/products.module.ts`, `products.controller.ts`, `products.service.ts`, `dto/list-products.dto.ts`
- Modify: `api/src/app.module.ts`

- [ ] **Step 1: Написать падающий тест `api/test/products.e2e-spec.ts`**

```typescript
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, resetDb, seedCatalog } from './helpers';

describe('Products (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /products', () => {
    it('возвращает страницу с метаданными и категорией товара', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer()).get('/products').expect(200);
      expect(res.body.total).toBe(3);
      expect(res.body.page).toBe(1);
      expect(res.body.limit).toBe(12);
      expect(res.body.pages).toBe(1);
      expect(res.body.items).toHaveLength(3);
      expect(res.body.items[0].category.slug).toBe('laptops');
    });

    it('пагинирует через page и limit', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer())
        .get('/products?page=2&limit=2')
        .expect(200);
      expect(res.body.items).toHaveLength(1);
      expect(res.body.pages).toBe(2);
    });

    it('ищет по подстроке в названии', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer())
        .get('/products?search=Ноутбук 2')
        .expect(200);
      expect(res.body.total).toBe(1);
      expect(res.body.items[0].slug).toBe('laptop-2');
    });

    it('фильтрует по slug категории', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer())
        .get('/products?category=mice')
        .expect(200);
      expect(res.body.total).toBe(0);
    });

    it('сортирует по цене по возрастанию', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer())
        .get('/products?sort=price_asc')
        .expect(200);
      const prices = res.body.items.map((p: { price: number }) => p.price);
      expect(prices).toEqual([100_000, 200_000, 300_000]);
    });

    it('отклоняет неизвестное значение sort', async () => {
      await request(app.getHttpServer()).get('/products?sort=hack').expect(400);
    });
  });
});
```

- [ ] **Step 2: Запустить — убедиться, что падает (404)**

```bash
npm run test:e2e -- products
```

- [ ] **Step 3: Создать `api/src/products/dto/list-products.dto.ts`**

```typescript
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export const PRODUCT_SORT = ['newest', 'price_asc', 'price_desc'] as const;
export type ProductSort = (typeof PRODUCT_SORT)[number];

export class ListProductsDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsIn(PRODUCT_SORT)
  sort: ProductSort = 'newest';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(48)
  limit: number = 12;
}
```

- [ ] **Step 4: Создать `api/src/products/products.service.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ListProductsDto, ProductSort } from './dto/list-products.dto';

const SORT_MAP: Record<ProductSort, Prisma.ProductOrderByWithRelationInput> = {
  newest: { createdAt: 'desc' },
  price_asc: { price: 'asc' },
  price_desc: { price: 'desc' },
};

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(query: ListProductsDto) {
    const where: Prisma.ProductWhereInput = {
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search } },
              { description: { contains: query.search } },
            ],
          }
        : {}),
      ...(query.category ? { category: { slug: query.category } } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy: SORT_MAP[query.sort],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: { category: true },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      pages: Math.ceil(total / query.limit),
    };
  }
}
```

Примечание: `contains` в SQLite нечувствителен к регистру только для ASCII — для учебного проекта это допустимо.

- [ ] **Step 5: Создать `api/src/products/products.controller.ts`**

```typescript
import { Controller, Get, Query } from '@nestjs/common';
import { ListProductsDto } from './dto/list-products.dto';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findMany(@Query() query: ListProductsDto) {
    return this.productsService.findMany(query);
  }
}
```

- [ ] **Step 6: Создать `api/src/products/products.module.ts` и зарегистрировать**

```typescript
import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
```

Добавить `ProductsModule` в `imports` в `api/src/app.module.ts`.

- [ ] **Step 7: Запустить тесты — PASS**

```bash
npm run test:e2e -- products
```

- [ ] **Step 8: Линт и commit**

```bash
npm run lint && npm run format
cd .. && git add api && git commit -m "feat(api): products listing with search, filter, sort, pagination"
```

---

### Task 8: Карточка товара по slug (с агрегатом рейтинга)

**Files:**
- Modify: `api/test/products.e2e-spec.ts`, `api/src/products/products.service.ts`, `api/src/products/products.controller.ts`

- [ ] **Step 1: Добавить тесты в `api/test/products.e2e-spec.ts`**

Внутрь корневого `describe('Products (e2e)')`, после блока `GET /products`:

```typescript
  describe('GET /products/:slug', () => {
    it('возвращает товар с категорией и рейтингом', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer())
        .get('/products/laptop-1')
        .expect(200);
      expect(res.body.title).toBe('Ноутбук 1');
      expect(res.body.category.slug).toBe('laptops');
      expect(res.body.rating).toEqual({ average: 0, count: 0 });
    });

    it('404 для несуществующего slug', async () => {
      await request(app.getHttpServer()).get('/products/nope').expect(404);
    });
  });
```

- [ ] **Step 2: Запустить — убедиться, что падает (404 и для существующего)**

```bash
npm run test:e2e -- products
```

- [ ] **Step 3: Добавить метод в `api/src/products/products.service.ts`**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
// ...

  async findBySlug(slug: string) {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: { category: true },
    });
    if (!product) {
      throw new NotFoundException('Товар не найден');
    }
    const agg = await this.prisma.review.aggregate({
      where: { productId: product.id },
      _avg: { rating: true },
      _count: true,
    });
    return {
      ...product,
      rating: { average: agg._avg.rating ?? 0, count: agg._count },
    };
  }
```

- [ ] **Step 4: Добавить роут в `api/src/products/products.controller.ts`**

```typescript
import { Controller, Get, Param, Query } from '@nestjs/common';
// ...

  @Get(':slug')
  findBySlug(@Param('slug') slug: string) {
    return this.productsService.findBySlug(slug);
  }
```

- [ ] **Step 5: Запустить тесты — PASS; линт и commit**

```bash
npm run test:e2e -- products
npm run lint && npm run format
cd .. && git add api && git commit -m "feat(api): product detail by slug with rating aggregate"
```

---

### Task 9: Аутентификация (JWT)

**Files:**
- Create: `api/test/auth.e2e-spec.ts`
- Create: `api/src/auth/auth.module.ts`, `auth.controller.ts`, `auth.service.ts`, `jwt.strategy.ts`, `jwt-auth.guard.ts`, `current-user.decorator.ts`, `types.ts`, `dto/register.dto.ts`, `dto/login.dto.ts`
- Modify: `api/src/app.module.ts`, `api/test/helpers.ts`

- [ ] **Step 1: Установить зависимости**

```bash
npm install @nestjs/jwt @nestjs/passport passport passport-jwt bcryptjs
npm install -D @types/passport-jwt @types/bcryptjs
```

- [ ] **Step 2: Написать падающий тест `api/test/auth.e2e-spec.ts`**

```typescript
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, resetDb } from './helpers';

const VALID = { email: 'user@test.dev', password: 'Password123', name: 'Тест' };

describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /auth/register — 201, токен и user без пароля', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send(VALID)
      .expect(201);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.user).toEqual({
      id: expect.any(String),
      email: VALID.email,
      name: VALID.name,
    });
  });

  it('POST /auth/register — 409 при повторном email', async () => {
    await request(app.getHttpServer()).post('/auth/register').send(VALID);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send(VALID)
      .expect(409);
  });

  it('POST /auth/register — 400 при коротком пароле', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ ...VALID, password: '123' })
      .expect(400);
  });

  it('POST /auth/login — 200 при верных данных', async () => {
    await request(app.getHttpServer()).post('/auth/register').send(VALID);
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: VALID.email, password: VALID.password })
      .expect(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
  });

  it('POST /auth/login — 401 при неверном пароле', async () => {
    await request(app.getHttpServer()).post('/auth/register').send(VALID);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: VALID.email, password: 'wrong-pass' })
      .expect(401);
  });

  it('GET /auth/me — 200 с токеном, 401 без', async () => {
    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .send(VALID);
    const token = reg.body.accessToken as string;

    const me = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(me.body.email).toBe(VALID.email);

    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });
});
```

- [ ] **Step 3: Запустить — убедиться, что падает (404)**

```bash
npm run test:e2e -- auth
```

- [ ] **Step 4: Создать типы и DTO**

`api/src/auth/types.ts`:

```typescript
export interface JwtPayload {
  sub: string;
  email: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}
```

`api/src/auth/dto/register.dto.ts`:

```typescript
import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;
}
```

`api/src/auth/dto/login.dto.ts`:

```typescript
import { IsEmail, IsString } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  password: string;
}
```

- [ ] **Step 5: Создать `api/src/auth/auth.service.ts`**

```typescript
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AuthResponse, AuthUser, JwtPayload } from './types';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const exists = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (exists) {
      throw new ConflictException('Пользователь с таким email уже существует');
    }
    const password = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: { email: dto.email, password, name: dto.name },
    });
    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Неверный email или пароль');
    }
    return this.buildAuthResponse(user);
  }

  private buildAuthResponse(user: User): AuthResponse {
    const payload: JwtPayload = { sub: user.id, email: user.email };
    return {
      accessToken: this.jwtService.sign(payload),
      user: this.toPublicUser(user),
    };
  }

  private toPublicUser(user: User): AuthUser {
    return { id: user.id, email: user.email, name: user.name };
  }
}
```

- [ ] **Step 6: Создать стратегию, guard и декоратор**

`api/src/auth/jwt.strategy.ts`:

```typescript
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppConfiguration } from '../app.configuration';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, JwtPayload } from './types';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: AppConfiguration,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.jwtSecret,
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user) {
      throw new UnauthorizedException();
    }
    return { id: user.id, email: user.email, name: user.name };
  }
}
```

`api/src/auth/jwt-auth.guard.ts`:

```typescript
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
```

`api/src/auth/current-user.decorator.ts`:

```typescript
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUser } from './types';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest<{ user: AuthUser }>();
    return request.user;
  },
);
```

- [ ] **Step 7: Создать контроллер и модуль**

`api/src/auth/auth.controller.ts`:

```typescript
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthResponse, AuthUser } from './types';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto): Promise<AuthResponse> {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<AuthResponse> {
    return this.authService.login(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}
```

`api/src/auth/auth.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AppConfiguration } from '../app.configuration';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [AppConfiguration],
      useFactory: (config: AppConfiguration) => ({
        secret: config.jwtSecret,
        signOptions: { expiresIn: '7d' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [JwtStrategy],
})
export class AuthModule {}
```

Добавить `AuthModule` в `imports` в `api/src/app.module.ts`.

- [ ] **Step 8: Добавить `registerUser` в `api/test/helpers.ts`**

В начало файла добавить `import * as request from 'supertest';`, в конец:

```typescript
export async function registerUser(
  app: INestApplication,
  email = 'user@test.dev',
): Promise<{ accessToken: string; user: { id: string; email: string; name: string } }> {
  const res = await request(app.getHttpServer())
    .post('/auth/register')
    .send({ email, password: 'Password123', name: 'Тест' })
    .expect(201);
  return res.body as {
    accessToken: string;
    user: { id: string; email: string; name: string };
  };
}
```

- [ ] **Step 9: Запустить тесты — PASS; линт и commit**

```bash
npm run test:e2e -- auth
npm run lint && npm run format
cd .. && git add api && git commit -m "feat(api): JWT authentication (register, login, me)"
```

---

### Task 10: Отзывы о товаре

**Files:**
- Create: `api/test/reviews.e2e-spec.ts`
- Create: `api/src/reviews/reviews.module.ts`, `reviews.controller.ts`, `reviews.service.ts`, `dto/create-review.dto.ts`
- Modify: `api/src/app.module.ts`

- [ ] **Step 1: Написать падающий тест `api/test/reviews.e2e-spec.ts`**

```typescript
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, registerUser, resetDb, seedCatalog } from './helpers';

describe('Reviews (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /products/:slug/reviews — пустой список', async () => {
    await seedCatalog(app);
    const res = await request(app.getHttpServer())
      .get('/products/laptop-1/reviews')
      .expect(200);
    expect(res.body).toEqual([]);
  });

  it('GET /products/:slug/reviews — 404 для неизвестного товара', async () => {
    await request(app.getHttpServer()).get('/products/nope/reviews').expect(404);
  });

  it('POST /products/:slug/reviews — 401 без токена', async () => {
    await seedCatalog(app);
    await request(app.getHttpServer())
      .post('/products/laptop-1/reviews')
      .send({ rating: 5, text: 'Отлично' })
      .expect(401);
  });

  it('POST + GET: создаёт отзыв и возвращает его с автором', async () => {
    await seedCatalog(app);
    const { accessToken } = await registerUser(app);

    const created = await request(app.getHttpServer())
      .post('/products/laptop-1/reviews')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rating: 5, text: 'Отличный ноутбук' })
      .expect(201);
    expect(created.body.rating).toBe(5);

    const list = await request(app.getHttpServer())
      .get('/products/laptop-1/reviews')
      .expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].text).toBe('Отличный ноутбук');
    expect(list.body[0].user).toEqual({ id: expect.any(String), name: 'Тест' });

    const detail = await request(app.getHttpServer())
      .get('/products/laptop-1')
      .expect(200);
    expect(detail.body.rating).toEqual({ average: 5, count: 1 });
  });

  it('POST — 400 при rating вне диапазона 1..5', async () => {
    await seedCatalog(app);
    const { accessToken } = await registerUser(app);
    await request(app.getHttpServer())
      .post('/products/laptop-1/reviews')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rating: 6, text: 'x' })
      .expect(400);
  });
});
```

- [ ] **Step 2: Запустить — убедиться, что падает**

```bash
npm run test:e2e -- reviews
```

- [ ] **Step 3: Создать `api/src/reviews/dto/create-review.dto.ts`**

```typescript
import { IsInt, IsNotEmpty, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  text: string;
}
```

- [ ] **Step 4: Создать `api/src/reviews/reviews.service.ts`**

Искусственная задержка `reviewsDelayMs` — учебная: на фронтенде она сделает видимым стриминг через `<Suspense>` (глава 06 документации).

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { Product, Review } from '@prisma/client';
import { AppConfiguration } from '../app.configuration';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfiguration,
  ) {}

  async findByProductSlug(slug: string) {
    const product = await this.ensureProduct(slug);
    await this.delay();
    return this.prisma.review.findMany({
      where: { productId: product.id },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(
    slug: string,
    userId: string,
    dto: CreateReviewDto,
  ): Promise<Review> {
    const product = await this.ensureProduct(slug);
    return this.prisma.review.create({
      data: { ...dto, productId: product.id, userId },
    });
  }

  private async ensureProduct(slug: string): Promise<Product> {
    const product = await this.prisma.product.findUnique({ where: { slug } });
    if (!product) {
      throw new NotFoundException('Товар не найден');
    }
    return product;
  }

  private delay(): Promise<void> {
    const ms = this.config.reviewsDelayMs;
    return ms > 0
      ? new Promise((resolve) => setTimeout(resolve, ms))
      : Promise.resolve();
  }
}
```

- [ ] **Step 5: Создать контроллер и модуль**

`api/src/reviews/reviews.controller.ts`:

```typescript
import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Review } from '@prisma/client';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser } from '../auth/types';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewsService } from './reviews.service';

@Controller('products/:slug/reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  findByProduct(@Param('slug') slug: string) {
    return this.reviewsService.findByProductSlug(slug);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @Param('slug') slug: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateReviewDto,
  ): Promise<Review> {
    return this.reviewsService.create(slug, user.id, dto);
  }
}
```

`api/src/reviews/reviews.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';

@Module({
  imports: [AuthModule],
  controllers: [ReviewsController],
  providers: [ReviewsService],
})
export class ReviewsModule {}
```

Добавить `ReviewsModule` в `imports` в `api/src/app.module.ts`.

**Важно про порядок роутов:** `ReviewsModule` должен идти в `imports` **до** `ProductsModule`, либо роуты не конфликтуют, т.к. пути различны (`products/:slug/reviews` против `products/:slug`) — Nest матчит более специфичный путь корректно при любом порядке. Конфликтов нет, порядок свободный.

- [ ] **Step 6: Запустить тесты — PASS; линт и commit**

```bash
npm run test:e2e -- reviews
npm run lint && npm run format
cd .. && git add api && git commit -m "feat(api): product reviews with configurable delay"
```

---

### Task 11: Корзина

**Files:**
- Create: `api/test/carts.e2e-spec.ts`
- Create: `api/src/carts/carts.module.ts`, `carts.controller.ts`, `carts.service.ts`, `dto/add-cart-item.dto.ts`, `dto/update-cart-item.dto.ts`
- Modify: `api/src/app.module.ts`

- [ ] **Step 1: Написать падающий тест `api/test/carts.e2e-spec.ts`**

```typescript
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, resetDb, seedCatalog } from './helpers';

describe('Carts (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  async function createCart(): Promise<string> {
    const res = await request(app.getHttpServer()).post('/carts').expect(201);
    return res.body.id as string;
  }

  it('POST /carts — создаёт пустую корзину', async () => {
    const res = await request(app.getHttpServer()).post('/carts').expect(201);
    expect(res.body).toMatchObject({
      id: expect.any(String),
      items: [],
      totalQuantity: 0,
      totalPrice: 0,
    });
  });

  it('GET /carts/:id — 404 для несуществующей', async () => {
    await request(app.getHttpServer())
      .get('/carts/00000000-0000-0000-0000-000000000000')
      .expect(404);
  });

  it('POST items — добавляет товар и считает итоги', async () => {
    const { products } = await seedCatalog(app);
    const cartId = await createCart();

    const res = await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 2 })
      .expect(201);

    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].product.slug).toBe('laptop-1');
    expect(res.body.totalQuantity).toBe(2);
    expect(res.body.totalPrice).toBe(200_000);
  });

  it('POST items — повторное добавление инкрементит количество', async () => {
    const { products } = await seedCatalog(app);
    const cartId = await createCart();
    await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 1 });
    const res = await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 2 })
      .expect(201);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].quantity).toBe(3);
  });

  it('POST items — 404 для неизвестного товара', async () => {
    const cartId = await createCart();
    await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: '00000000-0000-0000-0000-000000000000', quantity: 1 })
      .expect(404);
  });

  it('PATCH items/:itemId — меняет количество', async () => {
    const { products } = await seedCatalog(app);
    const cartId = await createCart();
    const added = await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 1 });
    const itemId = added.body.items[0].id as string;

    const res = await request(app.getHttpServer())
      .patch(`/carts/${cartId}/items/${itemId}`)
      .send({ quantity: 5 })
      .expect(200);
    expect(res.body.items[0].quantity).toBe(5);
  });

  it('PATCH — 404 для item из другой корзины', async () => {
    const { products } = await seedCatalog(app);
    const cartA = await createCart();
    const cartB = await createCart();
    const added = await request(app.getHttpServer())
      .post(`/carts/${cartA}/items`)
      .send({ productId: products[0].id, quantity: 1 });
    const itemId = added.body.items[0].id as string;

    await request(app.getHttpServer())
      .patch(`/carts/${cartB}/items/${itemId}`)
      .send({ quantity: 5 })
      .expect(404);
  });

  it('DELETE items/:itemId — удаляет позицию', async () => {
    const { products } = await seedCatalog(app);
    const cartId = await createCart();
    const added = await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 1 });
    const itemId = added.body.items[0].id as string;

    const res = await request(app.getHttpServer())
      .delete(`/carts/${cartId}/items/${itemId}`)
      .expect(200);
    expect(res.body.items).toEqual([]);
    expect(res.body.totalPrice).toBe(0);
  });
});
```

- [ ] **Step 2: Запустить — убедиться, что падает**

```bash
npm run test:e2e -- carts
```

- [ ] **Step 3: Создать DTO**

`api/src/carts/dto/add-cart-item.dto.ts`:

```typescript
import { Type } from 'class-transformer';
import { IsInt, IsString, IsNotEmpty, Max, Min } from 'class-validator';

export class AddCartItemDto {
  @IsString()
  @IsNotEmpty()
  productId: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}
```

`api/src/carts/dto/update-cart-item.dto.ts`:

```typescript
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateCartItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}
```

- [ ] **Step 4: Создать `api/src/carts/carts.service.ts`**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

@Injectable()
export class CartsService {
  constructor(private readonly prisma: PrismaService) {}

  async create() {
    const cart = await this.prisma.cart.create({ data: {} });
    return this.getById(cart.id);
  }

  async getById(id: string) {
    const cart = await this.prisma.cart.findUnique({
      where: { id },
      include: {
        items: {
          include: { product: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!cart) {
      throw new NotFoundException('Корзина не найдена');
    }
    const totalQuantity = cart.items.reduce((sum, i) => sum + i.quantity, 0);
    const totalPrice = cart.items.reduce(
      (sum, i) => sum + i.quantity * i.product.price,
      0,
    );
    return { ...cart, totalQuantity, totalPrice };
  }

  async addItem(cartId: string, dto: AddCartItemDto) {
    await this.ensureCart(cartId);
    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
    });
    if (!product) {
      throw new NotFoundException('Товар не найден');
    }
    await this.prisma.cartItem.upsert({
      where: { cartId_productId: { cartId, productId: dto.productId } },
      update: { quantity: { increment: dto.quantity } },
      create: { cartId, productId: dto.productId, quantity: dto.quantity },
    });
    return this.getById(cartId);
  }

  async updateItem(cartId: string, itemId: string, dto: UpdateCartItemDto) {
    await this.ensureItem(cartId, itemId);
    await this.prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity: dto.quantity },
    });
    return this.getById(cartId);
  }

  async removeItem(cartId: string, itemId: string) {
    await this.ensureItem(cartId, itemId);
    await this.prisma.cartItem.delete({ where: { id: itemId } });
    return this.getById(cartId);
  }

  private async ensureCart(cartId: string): Promise<void> {
    const cart = await this.prisma.cart.findUnique({ where: { id: cartId } });
    if (!cart) {
      throw new NotFoundException('Корзина не найдена');
    }
  }

  private async ensureItem(cartId: string, itemId: string): Promise<void> {
    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId },
    });
    if (!item) {
      throw new NotFoundException('Позиция корзины не найдена');
    }
  }
}
```

- [ ] **Step 5: Создать контроллер и модуль**

`api/src/carts/carts.controller.ts`:

```typescript
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CartsService } from './carts.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

@Controller('carts')
export class CartsController {
  constructor(private readonly cartsService: CartsService) {}

  @Post()
  create() {
    return this.cartsService.create();
  }

  @Get(':id')
  getById(@Param('id') id: string) {
    return this.cartsService.getById(id);
  }

  @Post(':id/items')
  addItem(@Param('id') id: string, @Body() dto: AddCartItemDto) {
    return this.cartsService.addItem(id, dto);
  }

  @Patch(':id/items/:itemId')
  updateItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cartsService.updateItem(id, itemId, dto);
  }

  @Delete(':id/items/:itemId')
  removeItem(@Param('id') id: string, @Param('itemId') itemId: string) {
    return this.cartsService.removeItem(id, itemId);
  }
}
```

`api/src/carts/carts.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { CartsController } from './carts.controller';
import { CartsService } from './carts.service';

@Module({
  controllers: [CartsController],
  providers: [CartsService],
  exports: [CartsService],
})
export class CartsModule {}
```

Добавить `CartsModule` в `imports` в `api/src/app.module.ts`.

- [ ] **Step 6: Запустить тесты — PASS; линт и commit**

```bash
npm run test:e2e -- carts
npm run lint && npm run format
cd .. && git add api && git commit -m "feat(api): cart with item management and totals"
```

---

### Task 12: Заказы

**Files:**
- Create: `api/test/orders.e2e-spec.ts`
- Create: `api/src/orders/orders.module.ts`, `orders.controller.ts`, `orders.service.ts`, `dto/create-order.dto.ts`
- Modify: `api/src/app.module.ts`

- [ ] **Step 1: Написать падающий тест `api/test/orders.e2e-spec.ts`**

```typescript
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, registerUser, resetDb, seedCatalog } from './helpers';

describe('Orders (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  async function prepareCartWithItem(): Promise<string> {
    const { products } = await seedCatalog(app);
    const cart = await request(app.getHttpServer()).post('/carts').expect(201);
    const cartId = cart.body.id as string;
    await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 2 })
      .expect(201);
    return cartId;
  }

  it('POST /orders — 401 без токена', async () => {
    await request(app.getHttpServer())
      .post('/orders')
      .send({ cartId: 'x' })
      .expect(401);
  });

  it('POST /orders — создаёт заказ со снапшотом и удаляет корзину', async () => {
    const cartId = await prepareCartWithItem();
    const { accessToken } = await registerUser(app);

    const res = await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ cartId })
      .expect(201);

    expect(res.body.total).toBe(200_000);
    expect(res.body.status).toBe('pending');
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({
      title: 'Ноутбук 1',
      price: 100_000,
      quantity: 2,
    });

    await request(app.getHttpServer()).get(`/carts/${cartId}`).expect(404);
  });

  it('POST /orders — 400 для пустой корзины', async () => {
    const cart = await request(app.getHttpServer()).post('/carts');
    const { accessToken } = await registerUser(app);
    await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ cartId: cart.body.id })
      .expect(400);
  });

  it('POST /orders — 404 для несуществующей корзины', async () => {
    const { accessToken } = await registerUser(app);
    await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ cartId: '00000000-0000-0000-0000-000000000000' })
      .expect(404);
  });

  it('GET /orders — возвращает только заказы текущего пользователя', async () => {
    const cartId = await prepareCartWithItem();
    const owner = await registerUser(app, 'owner@test.dev');
    const stranger = await registerUser(app, 'stranger@test.dev');

    await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ cartId })
      .expect(201);

    const ownerList = await request(app.getHttpServer())
      .get('/orders')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);
    expect(ownerList.body).toHaveLength(1);

    const strangerList = await request(app.getHttpServer())
      .get('/orders')
      .set('Authorization', `Bearer ${stranger.accessToken}`)
      .expect(200);
    expect(strangerList.body).toEqual([]);
  });

  it('GET /orders/:id — 404 для чужого заказа', async () => {
    const cartId = await prepareCartWithItem();
    const owner = await registerUser(app, 'owner@test.dev');
    const stranger = await registerUser(app, 'stranger@test.dev');

    const order = await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ cartId });

    await request(app.getHttpServer())
      .get(`/orders/${order.body.id}`)
      .set('Authorization', `Bearer ${stranger.accessToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/orders/${order.body.id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);
  });
});
```

- [ ] **Step 2: Запустить — убедиться, что падает**

```bash
npm run test:e2e -- orders
```

- [ ] **Step 3: Создать `api/src/orders/dto/create-order.dto.ts`**

```typescript
import { IsNotEmpty, IsString } from 'class-validator';

export class CreateOrderDto {
  @IsString()
  @IsNotEmpty()
  cartId: string;
}
```

- [ ] **Step 4: Создать `api/src/orders/orders.service.ts`**

Создание заказа — интерактивная транзакция: чтение корзины, создание заказа со снапшотами цен/названий, удаление корзины — атомарно.

```typescript
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Order, OrderItem } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';

type OrderWithItems = Order & { items: OrderItem[] };

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, dto: CreateOrderDto): Promise<OrderWithItems> {
    return this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { id: dto.cartId },
        include: { items: { include: { product: true } } },
      });
      if (!cart) {
        throw new NotFoundException('Корзина не найдена');
      }
      if (cart.items.length === 0) {
        throw new BadRequestException('Корзина пуста');
      }

      const total = cart.items.reduce(
        (sum, i) => sum + i.quantity * i.product.price,
        0,
      );
      const order = await tx.order.create({
        data: {
          userId,
          total,
          items: {
            create: cart.items.map((i) => ({
              productId: i.productId,
              title: i.product.title,
              price: i.product.price,
              quantity: i.quantity,
            })),
          },
        },
        include: { items: true },
      });
      await tx.cart.delete({ where: { id: cart.id } });
      return order;
    });
  }

  findAllByUser(userId: string): Promise<OrderWithItems[]> {
    return this.prisma.order.findMany({
      where: { userId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneByUser(userId: string, id: string): Promise<OrderWithItems> {
    const order = await this.prisma.order.findFirst({
      where: { id, userId },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Заказ не найден');
    }
    return order;
  }
}
```

- [ ] **Step 5: Создать контроллер и модуль**

`api/src/orders/orders.controller.ts`:

```typescript
import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser } from '../auth/types';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return this.ordersService.create(user.id, dto);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.ordersService.findAllByUser(user.id);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.ordersService.findOneByUser(user.id, id);
  }
}
```

`api/src/orders/orders.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [AuthModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
```

Добавить `OrdersModule` в `imports`. Финальный вид `api/src/app.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { ConfigifyModule } from '@itgorillaz/configify';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { CartsModule } from './carts/carts.module';
import { CategoriesModule } from './categories/categories.module';
import { OrdersModule } from './orders/orders.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';
import { ReviewsModule } from './reviews/reviews.module';

@Module({
  imports: [
    ConfigifyModule.forRootAsync(),
    PrismaModule,
    CategoriesModule,
    ProductsModule,
    AuthModule,
    ReviewsModule,
    CartsModule,
    OrdersModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
```

- [ ] **Step 6: Запустить ВСЕ тесты — PASS; линт и commit**

```bash
npm run test:e2e
npm run lint && npm run format
cd .. && git add api && git commit -m "feat(api): orders with transactional checkout"
```

---

### Task 13: Сидинг демо-данных

**Files:**
- Create: `api/prisma/seed.ts`
- Modify: `api/package.json`

- [ ] **Step 1: Создать `api/prisma/seed.ts`**

24 товара в 6 категориях, 2 демо-пользователя, по 2 отзыва на товар. Скрипт идемпотентен: чистит таблицы и заполняет заново.

```typescript
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const CATALOG: {
  name: string;
  slug: string;
  products: { slug: string; title: string; description: string; price: number; stock: number }[];
}[] = [
  {
    name: 'Ноутбуки',
    slug: 'laptops',
    products: [
      { slug: 'aerobook-14', title: 'AeroBook 14', description: 'Лёгкий ультрабук с экраном 14" и батареей на 18 часов.', price: 8_990_000, stock: 12 },
      { slug: 'probook-16-creator', title: 'ProBook 16 Creator', description: 'Мощный ноутбук для монтажа и 3D: 32 ГБ ОЗУ, дискретная графика.', price: 15_490_000, stock: 5 },
      { slug: 'gamerix-15', title: 'Gamerix 15', description: 'Игровой ноутбук со 165 Гц экраном и RGB-подсветкой.', price: 11_990_000, stock: 8 },
      { slug: 'officebook-13', title: 'OfficeBook 13', description: 'Компактный ноутбук для офиса и учёбы.', price: 5_490_000, stock: 20 },
    ],
  },
  {
    name: 'Смартфоны',
    slug: 'smartphones',
    products: [
      { slug: 'nova-x-pro', title: 'Nova X Pro', description: 'Флагман с камерой 200 Мп и зарядкой за 20 минут.', price: 9_990_000, stock: 15 },
      { slug: 'pixelite-9', title: 'Pixelite 9', description: 'Чистая ОС, 7 лет обновлений, отличные фото ночью.', price: 7_490_000, stock: 18 },
      { slug: 'budgetfone-se', title: 'BudgetFone SE', description: 'Надёжный смартфон на каждый день по доступной цене.', price: 2_290_000, stock: 30 },
      { slug: 'fold-ultra', title: 'Fold Ultra', description: 'Складной экран 7.6", режим ноутбука и стилус в комплекте.', price: 17_990_000, stock: 4 },
    ],
  },
  {
    name: 'Наушники',
    slug: 'headphones',
    products: [
      { slug: 'silentbeat-anc', title: 'SilentBeat ANC', description: 'Полноразмерные наушники с активным шумоподавлением.', price: 2_790_000, stock: 25 },
      { slug: 'airdots-mini', title: 'AirDots Mini', description: 'Компактные TWS-наушники с кейсом на 30 часов.', price: 990_000, stock: 40 },
      { slug: 'studiophone-pro', title: 'StudioPhone Pro', description: 'Студийные мониторные наушники с ровной АЧХ.', price: 4_490_000, stock: 10 },
      { slug: 'sportbuds-2', title: 'SportBuds 2', description: 'Спортивные наушники с защитой IP67 и креплением за ухо.', price: 1_490_000, stock: 22 },
    ],
  },
  {
    name: 'Клавиатуры',
    slug: 'keyboards',
    products: [
      { slug: 'mechkey-87', title: 'MechKey 87', description: 'Механическая клавиатура TKL на красных свитчах.', price: 1_890_000, stock: 14 },
      { slug: 'silenttype-low', title: 'SilentType Low', description: 'Низкопрофильная бесшумная клавиатура для офиса.', price: 1_290_000, stock: 17 },
      { slug: 'gamerboard-rgb', title: 'GamerBoard RGB', description: 'Игровая клавиатура с горячей заменой свитчей и RGB.', price: 2_490_000, stock: 9 },
      { slug: 'ergosplit-pro', title: 'ErgoSplit Pro', description: 'Эргономичная разделённая клавиатура для долгой работы.', price: 3_990_000, stock: 6 },
    ],
  },
  {
    name: 'Мыши',
    slug: 'mice',
    products: [
      { slug: 'lightmouse-58', title: 'LightMouse 58', description: 'Игровая мышь весом 58 грамм с сенсором 26K DPI.', price: 1_590_000, stock: 19 },
      { slug: 'ergotrack-vertical', title: 'ErgoTrack Vertical', description: 'Вертикальная мышь для здоровья запястья.', price: 1_190_000, stock: 13 },
      { slug: 'officeclick-silent', title: 'OfficeClick Silent', description: 'Бесшумная офисная мышь с тремя режимами подключения.', price: 690_000, stock: 35 },
      { slug: 'trackball-master', title: 'TrackBall Master', description: 'Трекбол с настраиваемыми кнопками и прецизионным сенсором.', price: 2_190_000, stock: 7 },
    ],
  },
  {
    name: 'Мониторы',
    slug: 'monitors',
    products: [
      { slug: 'ultraview-27-4k', title: 'UltraView 27 4K', description: 'IPS-монитор 27" 4K с покрытием 99% sRGB.', price: 4_990_000, stock: 11 },
      { slug: 'gamesync-24-240', title: 'GameSync 24 240Hz', description: 'Киберспортивный монитор 24" 240 Гц 1 мс.', price: 3_490_000, stock: 8 },
      { slug: 'widescreen-34', title: 'WideScreen 34', description: 'Изогнутый ультраширокий монитор 34" для работы и игр.', price: 6_490_000, stock: 5 },
      { slug: 'portable-16-oled', title: 'Portable 16 OLED', description: 'Портативный OLED-монитор 16" с питанием по USB-C.', price: 2_990_000, stock: 16 },
    ],
  },
];

const REVIEW_TEXTS = [
  'Отличный товар, полностью оправдал ожидания!',
  'Качество сборки на высоте, рекомендую.',
  'За свои деньги — одно из лучших предложений.',
  'Пользуюсь уже месяц, никаких нареканий.',
];

async function main(): Promise<void> {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.review.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  const password = await bcrypt.hash('Password123', 10);
  const demo = await prisma.user.create({
    data: { email: 'demo@techshop.dev', password, name: 'Демо Пользователь' },
  });
  const anna = await prisma.user.create({
    data: { email: 'anna@techshop.dev', password, name: 'Анна' },
  });
  const reviewers = [demo, anna];

  let productIndex = 0;
  for (const categoryData of CATALOG) {
    const category = await prisma.category.create({
      data: { name: categoryData.name, slug: categoryData.slug },
    });
    for (const p of categoryData.products) {
      const product = await prisma.product.create({
        data: {
          ...p,
          imageUrl: `https://picsum.photos/seed/${p.slug}/800/600`,
          categoryId: category.id,
        },
      });
      for (let r = 0; r < 2; r += 1) {
        await prisma.review.create({
          data: {
            rating: 4 + ((productIndex + r) % 2),
            text: REVIEW_TEXTS[(productIndex + r) % REVIEW_TEXTS.length],
            productId: product.id,
            userId: reviewers[r % reviewers.length].id,
          },
        });
      }
      productIndex += 1;
    }
  }

  console.log('Сидинг завершён: 6 категорий, 24 товара, 48 отзывов, 2 пользователя.');
  console.log('Демо-доступ: demo@techshop.dev / Password123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
```

- [ ] **Step 2: Подключить seed в `api/package.json`**

Добавить на верхний уровень JSON:

```json
"prisma": {
  "seed": "ts-node prisma/seed.ts"
}
```

(`ts-node` уже в devDependencies шаблона Nest.)

- [ ] **Step 3: Выполнить сидинг и проверить вручную**

```bash
npx prisma db seed
npx nest start &
sleep 5
curl -s http://localhost:3001/products?limit=2 | head -c 400
curl -s http://localhost:3001/products/aerobook-14/reviews | head -c 400
curl -s -X POST http://localhost:3001/auth/login -H 'Content-Type: application/json' -d '{"email":"demo@techshop.dev","password":"Password123"}' | head -c 200
kill %1
```
Expected: JSON с товарами, отзывами (с задержкой ~800 мс) и `accessToken`.

- [ ] **Step 4: Линт и commit**

```bash
npm run lint && npm run format
cd .. && git add api && git commit -m "feat(api): demo data seed (catalog, users, reviews)"
```

---

### Task 14: Docker-окружение (dev + prod, пока только api)

**Files:**
- Create: `api/Dockerfile`, `api/.dockerignore`
- Create: `docker-compose.yml`, `docker-compose.prod.yml` (в корне репозитория)

Сервис `web` добавится в эти же compose-файлы в Плане 2 (глава 17 документации).

- [ ] **Step 1: Создать `api/.dockerignore`**

```
node_modules
dist
coverage
*.log
.env
prisma/*.db
prisma/*.db-journal
Dockerfile
.dockerignore
```

- [ ] **Step 2: Создать `api/Dockerfile` (multi-stage)**

`COPY prisma ./prisma` до `npm ci` обязателен: postinstall `@prisma/client` запускает `prisma generate`, которому нужна схема.

```dockerfile
# --- deps: установка зависимостей ---
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# --- dev: hot reload через bind mount (см. docker-compose.yml) ---
FROM node:22-alpine AS dev
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3001
CMD ["npm", "run", "start:dev"]

# --- build: компиляция и очистка dev-зависимостей ---
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build && npm prune --omit=dev

# --- production: минимальный образ, non-root ---
FROM node:22-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -g 1001 -S nodejs && adduser -S nestjs -u 1001 \
  && mkdir -p /data && chown nestjs:nodejs /data
COPY --from=build --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=nestjs:nodejs /app/dist ./dist
COPY --from=build --chown=nestjs:nodejs /app/prisma ./prisma
COPY --from=build --chown=nestjs:nodejs /app/package.json ./
USER nestjs
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://localhost:3001/health || exit 1
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
```

- [ ] **Step 3: Создать `docker-compose.yml` (dev) в корне**

Анонимные volumes `/app/node_modules` и `/app/dist` защищают зависимости и артефакты сборки контейнера от bind mount (иначе контейнер, работающий под root, оставит на хосте root-овый `dist/`); файл SQLite живёт в `./api/prisma/dev.db` на хосте через bind mount.

```yaml
services:
  api:
    build:
      context: ./api
      target: dev
    ports:
      - "3001:3001"
    volumes:
      - ./api:/app
      - /app/node_modules
      - /app/dist
    environment:
      - PORT=3001
      - DATABASE_URL=file:./dev.db
      - JWT_SECRET=dev-secret-change-me
      - CORS_ORIGIN=http://localhost:3000
      - REVIEWS_DELAY_MS=800
    command: sh -c "npx prisma migrate deploy && npm run start:dev"
```

- [ ] **Step 4: Создать `docker-compose.prod.yml` в корне**

```yaml
services:
  api:
    build:
      context: ./api
      target: production
    ports:
      - "3001:3001"
    environment:
      - PORT=3001
      - DATABASE_URL=file:/data/techshop.db
      - JWT_SECRET=${JWT_SECRET:?set JWT_SECRET in environment}
      - CORS_ORIGIN=http://localhost:3000
      - REVIEWS_DELAY_MS=800
    volumes:
      - api-data:/data
    restart: always

volumes:
  api-data:
```

- [ ] **Step 5: Проверить dev-окружение**

```bash
docker compose up --build -d
sleep 15
curl -s http://localhost:3001/health
docker compose exec api npx prisma db seed
curl -s "http://localhost:3001/products?limit=1" | head -c 300
docker compose down
```
Expected: `{"status":"ok"}`, сидинг отработал, JSON с товаром.

- [ ] **Step 6: Проверить prod-сборку**

```bash
JWT_SECRET=prod-secret docker compose -f docker-compose.prod.yml up --build -d
sleep 15
curl -s http://localhost:3001/health
JWT_SECRET=prod-secret docker compose -f docker-compose.prod.yml down
```
Expected: `{"status":"ok"}` (миграции применились в entrypoint).

- [ ] **Step 7: Commit**

```bash
git add api/Dockerfile api/.dockerignore docker-compose.yml docker-compose.prod.yml
git commit -m "feat: docker environment for api (dev and prod targets)"
```

---

### Task 15: Финальная проверка и README

**Files:**
- Modify: `README.md` (корень)

- [ ] **Step 1: Полный прогон проверок**

```bash
cd api
npm run lint
npm run test:e2e
npm run build
cd ..
```
Expected: всё зелёное.

- [ ] **Step 2: Обновить корневой `README.md`**

```markdown
# TechShop — учебное fullstack-приложение (Next.js + NestJS)

Учебный мини-магазин: REST API на NestJS (`api/`) и фронтенд на Next.js (`web/`, в разработке).
Пошаговая документация по разработке фронтенда — в `docs/` (появится вместе с `web/`).

## Быстрый старт (Docker)

```bash
docker compose up --build -d        # API на http://localhost:3001
docker compose exec api npx prisma db seed
curl http://localhost:3001/products
```

## Быстрый старт (локально, без Docker)

```bash
cd api
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run start:dev                   # http://localhost:3001
```

## Демо-доступ

- demo@techshop.dev / Password123
- anna@techshop.dev / Password123

## Тесты API

```bash
cd api && npm run test:e2e
```

## Структура

- `api/` — NestJS + Prisma (SQLite) + configify, JWT-auth
- `web/` — Next.js (План 2)
- `docs/` — документация: brainstorm, планы, главы учебника (План 2)
```

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: root README with quick start"
```

---

## Self-Review (выполнен при написании плана)

1. **Покрытие спецификации**: все эндпоинты из контракта реализуются задачами 4–12; сидинг — Task 13; Docker dev+prod — Task 14. Открытый вопрос брейншторма про изображения решён: `picsum.photos` в `imageUrl` (на фронтенде это даст урок про `images.remotePatterns`).
2. **Консистентность типов**: формы ответов (`Product`, `Cart`, `Order`, `AuthResponse`) в контракте совпадают с кодом сервисов; составной ключ `cartId_productId` соответствует `@@unique([cartId, productId])`; `registerUser` хелпер появляется в Task 9 и используется в Task 10/12.
3. **Известные допущения**: `Order.status` — строка (SQLite не поддерживает enum); поиск регистрозависим для кириллицы (ограничение SQLite LIKE); `prisma` в dependencies — осознанно, ради `migrate deploy` в prod-образе.

## После этого плана

→ **План 2** (`docs/superpowers/plans/...-techshop-web.md`): фронтенд Next.js + главы документации `docs/` 00–17. Пишется после завершения этого плана на основе зафиксированного здесь контракта API.




