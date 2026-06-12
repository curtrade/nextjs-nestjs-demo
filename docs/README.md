# Учебник: фронтенд интернет-магазина на Next.js

Пошаговое строительство TechShop — фронтенда (`web/`) поверх готового
NestJS API (`api/`). Next.js 16, App Router, React 19, TypeScript,
Tailwind CSS 4, Vitest + Testing Library, Playwright, Docker.

## Как читать

Каждая глава соответствует одному коммиту в истории репозитория:
`git log --oneline` покажет ту же последовательность, что и оглавление
ниже (`+ docs NN` в конце сообщения — номер главы). Можно читать главу
и смотреть диff соответствующего коммита, а можно идти за текстом
и набирать код самостоятельно — главы содержат весь необходимый код
и команды проверки.

Перед началом запустите API: глава 00 объясняет, как (Docker или локально,
плюс сидинг демо-данных).

## Оглавление

| № | Глава | О чём |
|---|---|---|
| 00 | [Обзор проекта и API](00-obzor-proekta-i-api.md) | Что строим, BFF-архитектура, запуск API, полная таблица эндпоинтов |
| 01 | [Создание проекта](01-sozdanie-proekta.md) | create-next-app и его флаги, Prettier, Vitest, первый TDD-цикл, env-переменные |
| 02 | [Основы App Router](02-app-router-osnovy.md) | layout vs page, `next/link`, `next/font`, `next/image`, Tailwind-минимум |
| 03 | [Server Components и данные](03-server-components-i-dannye.md) | RSC, fetch в компонентах, слой `lib/api`, `Promise.all` против waterfall |
| 04 | [Динамические маршруты](04-dinamicheskie-marshruty.md) | `[slug]`, Promise-params, `generateStaticParams`, SSG/ISR, `notFound()` |
| 05 | [Кэширование](05-keshirovanie.md) | Четыре слоя кэша Next, `revalidate` vs `no-store` vs теги, стратегия всего приложения |
| 06 | [searchParams, фильтры и стриминг](06-search-params-i-striming.md) | Состояние в URL, debounce, `loading.tsx`, Suspense и стриминг отзывов |
| 07 | [Client Components и контекст](07-client-components.md) | `'use client'`, children-паттерн, route handler как BFF-прокси, значок корзины |
| 08 | [Server Actions и формы](08-server-actions-i-formy.md) | `'use server'`, `useTransition`, `revalidatePath`, корзина по-настоящему |
| 09 | [Optimistic UI](09-optimistic-ui.md) | `useOptimistic` шаг за шагом, откат при ошибке, границы применимости |
| 10 | [Аутентификация и кабинет](10-autentifikaciya.md) | JWT в httpOnly-cookie, `useActionState`, proxy/middleware, цена `cookies()` |
| 11 | [Модальные окна](11-modalnye-okna.md) | Parallel и intercepting routes, `default.tsx`, quick view товара |
| 12 | [Metadata, OG и SEO](12-metadata-i-seo.md) | `generateMetadata`, `next/og`, sitemap, robots, файловые конвенции |
| 13 | [Обработка ошибок](13-obrabotka-oshibok.md) | `error.tsx`, `global-error.tsx`, `not-found.tsx`, `unstable_rethrow` |
| 14 | [Тестирование компонентов](14-testirovanie-komponentov.md) | Vitest + RTL, философия ролей, мок server actions, что юнитами не тестируем |
| 15 | [E2E-тесты: Playwright](15-e2e-playwright.md) | Сквозной сценарий покупки, локаторы по ролям, webServer, стриминг в тестах |
| 16 | [Production-сборка](16-production-sborka.md) | Чтение вывода `next build`, ○/●/ƒ, `output: 'standalone'`, env рантайм vs билдтайм |
| 17 | [Докеризация](17-dokerizaciya.md) | Multi-stage Dockerfile, два base URL, SSG в Docker, полное compose-окружение |

## Служебные документы

- [brainstorms/](brainstorms/) — проработка требований до начала разработки
- [superpowers/plans/](superpowers/plans/) — implementation-планы, по которым шла работа
