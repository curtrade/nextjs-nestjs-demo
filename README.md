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
