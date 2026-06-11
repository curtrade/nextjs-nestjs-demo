---
date: 2026-06-11
topic: techshop-nextjs-learning-app
---

# TechShop — учебное fullstack-приложение для изучения Next.js

## Что строим

Учебный мини-магазин «TechShop»: простое REST API на NestJS (бэкенд — вспомогательный, без подробной документации) и фронтенд на Next.js (App Router), разработка которого описывается в пошаговой документации на русском языке. Каждая глава документации — один шаг разработки, раскрывающий конкретную тему React/Next.js: от создания проекта до тестирования и продакшен-сборки.

Функциональность: каталог товаров с категориями, поиском, фильтрами и пагинацией; страница товара с отзывами; корзина; оформление заказа; регистрация/логин (JWT); личный кабинет с историей заказов; модальное окно быстрого просмотра товара.

## Почему такой подход

Рассматривались три концепции: мини-магазин, блог-платформа, kanban-доска. Выбран **мини-магазин** — он естественно покрывает самый широкий спектр тем Next.js: статика и ISR (страницы товаров), SEO/metadata, динамика по searchParams (каталог), мутации через Server Actions (корзина, заказы), optimistic UI, продвинутый роутинг (модалка быстрого просмотра), middleware (защита кабинета). Блог слаб в интерактивности, kanban — в кэшировании и SEO.

## Ключевые решения

- **Концепция: мини-магазин** — максимальное покрытие тем (выбор пользователя).
- **Аутентификация: JWT** в httpOnly-cookies + Next.js middleware — раскрывает продвинутые темы (выбор пользователя).
- **Обязательные продвинутые темы** (выбор пользователя): кэширование и ISR; parallel/intercepting routes; optimistic UI (useOptimistic, useTransition, useActionState); тестирование фронтенда (Vitest + RTL, Playwright e2e).
- **Стек фронтенда**: Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS. Данные — нативный `fetch` в Server Components и Server Actions, без сторонних клиентов данных (YAGNI, фокус на возможностях самого Next.js).
- **Стек бэкенда**: NestJS + Prisma + SQLite + `@itgorillaz/configify`. Сидинг тестовых данных (товары, категории, отзывы, демо-пользователь). SQLite сохранён осознанно даже при наличии Docker (выбор пользователя): без лишнего сервиса БД, файл базы — в named volume.
- **Docker-окружение** (выбор пользователя — полный объём):
  - **Dev**: `docker-compose.yml` с сервисами `api` и `web`; bind mounts исходников для hot reload + анонимные volumes для `node_modules` и `.next`; named volume для файла SQLite; сервисы общаются по именам внутри сети compose.
  - **Prod**: multi-stage Dockerfiles (deps → dev → build → production) для обоих приложений; Next.js собирается с `output: 'standalone'`; non-root user, healthcheck, `.dockerignore`; запуск через `docker-compose.prod.yml`.
  - **Учебный акцент**: два base URL для API (server-side `http://api:3001` внутри сети Docker vs `http://localhost:3001` из браузера) — классический подводный камень Next.js в Docker, разбирается в документации.
- **Структура репозитория**: два каталога `api/` и `web/` в одном репозитории, без monorepo-инструментов (YAGNI).
- **Документация**: `docs/` с нумерованными главами (`01-...md`, `02-...md`), на русском; объясняется **только** фронтенд; глава 00 — обзор API и запуск бэкенда «как есть».
- **Процесс разработки**: TDD; ESLint + Prettier с первого шага (правило пользователя из CLAUDE.md).

## План глав документации (черновик)

00. Обзор проекта и API, запуск бэкенда
01. Создание проекта Next.js: структура, TypeScript, ESLint/Prettier, Tailwind
02. Основы App Router: layout, страницы, навигация, next/font, next/image
03. Server Components и получение данных: каталог товаров
04. Динамические маршруты: страница товара, generateStaticParams, ISR
05. Кэширование: fetch cache, revalidate, теги
06. searchParams: поиск, фильтры, пагинация; loading.tsx, Suspense, streaming (отзывы)
07. Client Components: границы клиент/сервер, интерактивность корзины
08. Server Actions и формы: useActionState, валидация
09. Optimistic UI: useOptimistic, useTransition
10. Аутентификация: cookies, middleware, защищённые маршруты и Server Actions
11. Parallel/Intercepting routes: модалка быстрого просмотра товара
12. Metadata и SEO: generateMetadata, OG, sitemap, robots
13. Обработка ошибок: error.tsx, not-found.tsx
14. Тестирование компонентов: Vitest + React Testing Library
15. E2E-тестирование: Playwright
16. Production-сборка и оптимизация
17. Докеризация Next.js: standalone output, multi-stage Dockerfile, Docker Compose (dev и prod), сетевые нюансы (server-side vs browser-side URL API)

## Открытые вопросы

- Источник изображений товаров: локальные placeholder-файлы или внешний сервис (важно для главы про next/image; решить на этапе планирования).
- Нужна ли глава про деплой в облако (Vercel) — за рамками минимального объёма; докеризация покрывается главой 17.

## Следующие шаги

→ Детальное планирование реализации (порядок: API → фронтенд по главам → документация синхронно с кодом).
