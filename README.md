# TechShop — учебное fullstack-приложение (Next.js + NestJS)

Учебный мини-магазин: REST API на NestJS (`api/`) и фронтенд на Next.js 16 (`web/`).
Пошаговый учебник по разработке фронтенда — [docs/README.md](docs/README.md)
(18 глав, каждая соответствует коммиту в истории).

## Быстрый старт (Docker)

```bash
docker compose up --build -d        # API :3001 + Web :3000 (hot reload)
docker compose exec api npx prisma db seed
# открыть http://localhost:3000
```

Production-вариант (standalone-образы, restart always):

```bash
JWT_SECRET=<секрет> docker compose -f docker-compose.prod.yml up --build -d
JWT_SECRET=<секрет> docker compose -f docker-compose.prod.yml exec api npx prisma db seed
```

## Быстрый старт (локально, без Docker)

```bash
# API
cd api
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run start:dev                   # http://localhost:3001

# Web (второй терминал)
cd web
cp .env.example .env.local
npm install
npm run dev                         # http://localhost:3000
```

## Демо-доступ

- demo@techshop.dev / Password123
- anna@techshop.dev / Password123

## Скрипты

| Где | Команда | Что делает |
|---|---|---|
| `api/` | `npm run test:e2e` | e2e-тесты API (supertest) |
| `api/` | `npm run lint` | ESLint |
| `web/` | `npm run test` | юнит/компонентные тесты (Vitest + RTL) |
| `web/` | `npm run test:e2e` | e2e-тесты (Playwright; нужен запущенный API) |
| `web/` | `npm run lint` / `npm run format` | ESLint / Prettier |
| `web/` | `npm run build` | production-сборка (SSG ходит в API — он должен работать) |

## Структура

- `api/` — NestJS + Prisma (SQLite) + configify, JWT-auth
- `web/` — Next.js 16 (App Router, React 19, Tailwind 4), BFF поверх API
- `docs/` — учебник (главы 00–17), brainstorm и планы

## Известные ограничения

- **Поиск по каталогу регистрозависим для кириллицы.** Каталог хранится
  в SQLite, а её `LIKE` сворачивает регистр только для ASCII: запрос
  «лёгкий» не найдёт «Лёгкий», тогда как «aerobook» находит «AeroBook».
  Prisma-режим `mode: 'insensitive'` на SQLite не поддерживается.
  Если ограничение станет мешать: хранить рядом нормализованное поле
  (например, `titleLower`) и искать по нему — либо перейти на PostgreSQL,
  где регистронезависимый поиск работает из коробки.

- [Код-ревью от ChatGPT v5.5 и дальнейшие шаги](code-review.md)
