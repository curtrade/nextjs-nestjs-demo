# Глава 16. Production-сборка

## Цель главы

Понять, что именно делает `next build`, прочитать его вывод как открытую
книгу и собрать самодостаточный артефакт (`output: 'standalone'`), который
в главе 17 поедет в Docker.

## Что делает next build

`npm run build` (в Next 16 — Turbopack по умолчанию) выполняет:

1. **Компиляцию** TypeScript/JSX → оптимизированные серверные и клиентские
   бандлы (минификация, tree shaking, код-сплиттинг по маршрутам).
2. **Проверку типов** — наша сборка однажды упала здесь на устаревшей
   сигнатуре `revalidateTag` (глава 10), и это лучший момент для такой
   находки.
3. **Пререндер** всего, что может быть статическим, и **сбор маршрутной
   таблицы** — та самая сводка со значками.

## Читаем вывод сборки

```
Route (app)
┌ ƒ /
├ ƒ /_not-found
├ ƒ /(.)products/[slug]
├ ƒ /account/orders
├ ƒ /account/orders/[id]
├ ƒ /api/cart
├ ƒ /cart
├ ƒ /login
├ ƒ /products
├ ƒ /products/[slug]
├ ƒ /products/-/opengraph-image
├ ƒ /register
├ ○ /robots.txt
└ ƒ /sitemap.xml

ƒ Proxy (Middleware)

○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand
```

Легенда: `○` — статика, готовая на сборке; `●` — SSG по
`generateStaticParams`; `ƒ` — рендер на каждый запрос.

Маршрут за маршрутом, **почему именно так** (история всего учебника
в одной таблице):

| Маршрут | Статус | Причина |
|---|---|---|
| `/robots.txt` | ○ | чистая функция без данных — единственная статика |
| `/` | ƒ | `no-store` у списка новинок (гл. 03) + cookies в шапке (гл. 10) |
| `/products` | ƒ | `searchParams` + `no-store` (гл. 06) |
| `/products/[slug]` | ƒ | был ● в гл. 04, стал ƒ: `no-store` отзывов (гл. 06) и cookies (гл. 10) |
| `/cart`, `/account/*` | ƒ | `cookies()` — персональные данные (гл. 08, 10) |
| `/login`, `/register`, `/_not-found` | ƒ | cookies в Header через корневой layout (гл. 10) |
| `/api/cart`, `/sitemap.xml`, og-image | ƒ | route handlers с живыми данными |
| `Proxy (Middleware)` | ƒ | наш `proxy.ts` — выполняется до маршрутов |

Поучительно сравнить с главой 02, где всё было `○`: каждая «динамизация» —
осознанная плата за живые данные, корзину и логин (главы 05 и 10 фиксировали
эти решения).

## output: 'standalone'

Обычный `next start` требует рядом полный `node_modules` (у нас ~натянутые
сотни мегабайт со всеми dev-зависимостями). Для деплоя это лишнее. Одна
строка в `next.config.ts`:

```ts
const nextConfig: NextConfig = {
  // Самодостаточная prod-сборка: .next/standalone содержит server.js
  // и минимум node_modules — то, что поедет в Docker-образ (глава 17).
  output: 'standalone',
  // …
};
```

Теперь сборка дополнительно складывает в `.next/standalone/` **самодостаточное
приложение**: свой `server.js`, `package.json` и урезанный `node_modules`,
куда вошло только то, что реально импортируется в рантайме. У нас это 57 МБ —
против сотен в полном `node_modules`.

Чего в standalone **нет** намеренно:

- `public/` — статика отдаётся CDN-ом или копируется руками;
- `.next/static/` — клиентские бандлы, та же логика (обычно на CDN).

## Локальный прогон standalone

```bash
npm run build
cp -r public .next/standalone/public
cp -r .next/static .next/standalone/.next/static
PORT=3010 API_URL=http://localhost:3001 node .next/standalone/server.js
```

Проверка: `curl localhost:3010` → 200, каталог и страницы товаров работают.
Это ровно те три шага, которые в главе 17 станут слоями Dockerfile.

### env: рантайм vs билдтайм

Заметьте, как передан `API_URL` — переменной окружения **при запуске**.
Запомните правило:

- **Серверные переменные** (наш `API_URL`) читаются **в рантайме** — один
  и тот же образ можно запустить против разных API, не пересобирая.
- **`NEXT_PUBLIC_*`** переменные **запекаются в клиентский бандл на сборке** —
  поменять их без пересборки нельзя. У нас таких нет (BFF, глава 01), и это
  ещё одно преимущество выбранной архитектуры.

`.env.local` в standalone не копируется — и хорошо: продовые секреты передают
окружением (Docker env, systemd, секрет-менеджеры), а не файлом в образе.

## Чек-лист перед продом

- [x] `npm run lint`, `npm run test`, `npm run test:e2e` зелёные.
- [x] `npm run build` без ошибок типов и предупреждений.
- [x] Маршрутная таблица соответствует ожиданиям (нет случайно
      «динамизированных» маршрутов — а каждая ƒ объяснима).
- [x] Изображения: `remotePatterns` перечисляет только нужные хосты.
- [x] Секреты не в репозитории; `API_URL` приходит из окружения.
- [x] `metadataBase`/`SITE_URL` настроены: переменная описана
      в `.env.example`, в Docker передаётся build-аргументом и env
      (глава 17). Помните: `robots`/`sitemap` запекаются на сборке —
      runtime-переменной недостаточно.
- [ ] Docker-образ — глава 17.

## Что мы узнали

- `next build`: компиляция → типы → пререндер + маршрутная таблица.
- Таблица читается по легенде ○/●/ƒ, и у каждого нашего ƒ есть причина
  (мы их выбирали в главах 03–10 сознательно).
- `output: 'standalone'` — самодостаточные 57 МБ вместо полного node_modules;
  `public` и `.next/static` копируются отдельно.
- Серверные env — рантайм; `NEXT_PUBLIC_*` — билдтайм. BFF избавил нас
  от второй категории.

## Документация

- next build: <https://nextjs.org/docs/app/api-reference/cli/next#next-build-options>
- output standalone: <https://nextjs.org/docs/app/api-reference/config/next-config-js/output>
- Self-hosting: <https://nextjs.org/docs/app/guides/self-hosting>
- Production checklist: <https://nextjs.org/docs/app/guides/production-checklist>
