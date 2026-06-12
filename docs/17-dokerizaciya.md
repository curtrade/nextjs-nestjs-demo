# Глава 17. Докеризация web и полное окружение

## Цель главы

Упаковать Next.js-приложение в Docker-образ на базе standalone-сборки из
главы 16 и получить два полных окружения одной командой: dev с hot reload
и production с минимальными образами.

## Два base URL: схема сети

Самое важное, что нужно понять до написания Dockerfile, — **у приложения
два сетевых мира**:

```
браузер ──http://localhost:3000──▶ [web: Next.js] ──http://api:3001──▶ [api: NestJS]
   │                                    │
   └── видит только порт 3000           └── compose-сеть: сервисы видят
       (плюс 3001 для отладки)              друг друга по именам сервисов
```

- **Браузер** ходит на `localhost:3000` — к Next-серверу. Благодаря BFF
  (глава 00) ему больше ничего не нужно: данные, корзина и логин идут
  через server components, actions и route handlers.
- **Next внутри compose-сети** ходит к API по имени сервиса:
  `API_URL=http://api:3001`. Встроенный DNS Docker резолвит `api`
  в адрес контейнера.

Если бы у нас были `NEXT_PUBLIC_*`-переменные с адресом API, пришлось бы
держать **оба** URL и не путать их. BFF избавил нас от целого класса
конфигурационных ошибок — ещё один плюс выбранной архитектуры.

## Dockerfile: четыре стадии

`web/Dockerfile` повторяет структуру API-шного (глава про Docker для API),
но production-стадия собирается из standalone-артефакта:

```dockerfile
# --- deps: установка зависимостей ---
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# --- dev: hot reload через bind mount (см. docker-compose.yml) ---
FROM node:22-alpine AS dev
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]

# --- build: production-сборка ---
FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_BUILD_SKIP_SSG=1
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# --- production: standalone-артефакт, non-root ---
FROM node:22-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public
USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/robots.txt || exit 1
CMD ["node", "server.js"]
```

Обратите внимание на три `COPY` production-стадии — это ровно те три шага,
которые мы делали руками в главе 16 (`server.js` + урезанный `node_modules`,
клиентские бандлы `.next/static`, статика `public`). Docker просто
зафиксировал их в виде слоёв.

Healthcheck дёргает `/robots.txt` — единственный статический маршрут:
он проверяет живость Next-сервера, не нагружая API при каждой пробе.

## SSG в Docker-сборке: trade-off

Стадия `build` выполняется командой `docker compose build` — **до** запуска
сервисов. API в этот момент не существует, а `generateStaticParams` из
главы 04 ходит в API за списком товаров. Сборка падала бы на первом же
`fetch`.

Решение — переменная `NEXT_BUILD_SKIP_SSG`, которая убирает экспорт
`generateStaticParams` целиком:

```ts
// src/app/products/[slug]/page.tsx
async function loadStaticParams() {
  const { items } = await getProducts({ limit: 48 });
  return items.map((product) => ({ slug: product.slug }));
}

export const generateStaticParams = process.env.NEXT_BUILD_SKIP_SSG
  ? undefined
  : loadStaticParams;
```

Без экспорта Next считает маршрут обычным динамическим (`ƒ`) — страницы
товаров рендерятся по требованию, как и все остальные.

**Почему не `return []`?** Первая версия этого кода возвращала пустой
массив — и сборка проходила, но в рантайме каждая страница товара падала
с ошибкой `Page changed from static to dynamic at runtime, reason: cookies`.
Логика Next такова: раз `generateStaticParams` есть, маршрут — SSG (`●`);
с непустым списком путей пререндер наткнулся бы на `cookies()` в шапке
(глава 10) и честно перевёл бы маршрут в `ƒ` ещё на сборке, но с пустым
списком проверять нечего — маршрут остался «статическим», и первый же
запрос с куками уронил его. Урок: **выключать SSG нужно отсутствием
экспорта, а не пустым списком путей**.

Trade-off честный: локальный `npm run build` продолжает демонстрировать
SSG (глава 04), а Docker-образ обходится без пререндера товаров — при
динамическом с главы 10 маршруте мы теряем ровно ничего.

## Compose: dev-окружение

```yaml
# docker-compose.yml (фрагмент)
  web:
    build:
      context: ./web
      target: dev
    ports:
      - "3000:3000"
    volumes:
      - ./web:/app
      - /app/node_modules
      - /app/.next
    environment:
      - API_URL=http://api:3001
    depends_on:
      api:
        condition: service_healthy
```

Ключевые решения:

- **Bind mount `./web:/app`** — правки исходников на хосте мгновенно
  видны в контейнере, `next dev` пересобирает на лету.
- **Анонимные volumes `/app/node_modules` и `/app/.next`** — урок из
  докеризации API: эти каталоги живут только в контейнере. Bind mount их
  не затирает хостовыми (возможно, несовместимыми) версиями, а на хосте
  не появляются файлы, принадлежащие root.
- **`depends_on` с `condition: service_healthy`** — web стартует после
  того, как healthcheck API вернул успех, а не просто после запуска
  контейнера. Для этого dev-сервису API добавлен compose-healthcheck
  на `GET /health`.

### Подводный камень: rmdir точки монтирования

Тот же приём с анонимным volume для `/app/dist` у API обернулся ошибкой:

```
Error  EBUSY: resource busy or locked, rmdir '/app/dist'
```

`nest start --watch` с `deleteOutDir: true` пытается **удалить каталог
`dist` целиком** — а удалить точку монтирования нельзя, она «занята»
самим Docker. Лечится отключением `deleteOutDir` в `nest-cli.json`:
содержимое каталога перезаписывается свободно, проблема только
с удалением самого каталога. Запомните симптом `EBUSY ... rmdir` —
он всегда означает «кто-то пытается удалить mount point».

## Compose: production

```yaml
# docker-compose.prod.yml (фрагмент)
  web:
    build:
      context: ./web
      target: production
    ports:
      - "3000:3000"
    environment:
      - API_URL=http://api:3001
    depends_on:
      api:
        condition: service_healthy
    restart: always
```

Никаких volumes — образ самодостаточен. `restart: always` поднимает
контейнер после сбоев и перезагрузки хоста. `API_URL` приходит из
окружения **в рантайме** (глава 16): один и тот же образ можно запустить
против любого API.

## Сидинг демо-данных

В production-образе API нет dev-зависимостей — `ts-node`, которым сидер
запускался раньше, после `npm prune --omit=dev` исчезает. Вместо него
используем встроенную в Node 22 поддержку TypeScript:

```json
// api/package.json
"prisma": {
  "seed": "node --experimental-strip-types prisma/seed.ts"
}
```

`--experimental-strip-types` просто стирает аннотации типов (наш сидер
использует только «стираемый» синтаксис — интерфейсы и аннотации), поэтому
одна и та же команда работает локально, в dev- и в prod-контейнере:

```bash
docker compose exec api npx prisma db seed                       # dev
docker compose -f docker-compose.prod.yml exec api npx prisma db seed  # prod
```

## Проверка обоих окружений

```bash
# dev: hot reload, исходники с хоста
docker compose up --build -d
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/products  # 200

# production: standalone-образы, healthchecks, restart always
docker compose down
JWT_SECRET=... docker compose -f docker-compose.prod.yml up --build -d
docker compose -f docker-compose.prod.yml exec api npx prisma db seed
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/products/aerobook-14  # 200
```

## Что мы узнали

- Два base URL: браузер → `localhost:3000`, Next → `http://api:3001`
  по имени сервиса в compose-сети; BFF сократил это до одной серверной
  переменной.
- Production-стадия Dockerfile = три `COPY` standalone-артефакта
  из главы 16 + non-root пользователь + healthcheck.
- SSG требует доступного API на сборке; в Docker выключаем его
  **отсутствием экспорта** `generateStaticParams` — пустой массив
  оставил бы маршрут «статическим» и уронил бы его в рантайме
  на `cookies()`.
- Анонимные volumes защищают `node_modules` и `.next` от bind mount,
  но точку монтирования нельзя удалять — `EBUSY ... rmdir` лечится
  отключением `deleteOutDir`.
- Сидер на `node --experimental-strip-types` работает без `ts-node`
  даже в prod-образе.

## Документация

- Деплой Next.js в Docker: <https://nextjs.org/docs/app/getting-started/deploying#docker>
- output standalone: <https://nextjs.org/docs/app/api-reference/config/next-config-js/output>
- Compose healthchecks и depends_on: <https://docs.docker.com/compose/how-tos/startup-order/>
- Type stripping в Node.js: <https://nodejs.org/api/typescript.html#type-stripping>
