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
# NEXT_BUILD_SKIP_SSG: на момент docker build API-сервис ещё не запущен,
# поэтому экспорт generateStaticParams убирается — страницы товаров
# отрендерятся по требованию (trade-off разобран в главе 17).
# SITE_URL нужен уже на сборке: robots.txt и sitemap.xml — статические
# маршруты, их базовый адрес запекается в build-time.
FROM node:22-alpine AS build
WORKDIR /app
ARG SITE_URL=http://localhost:3000
ENV SITE_URL=$SITE_URL
ENV NEXT_BUILD_SKIP_SSG=1
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# --- production: standalone-артефакт, non-root ---
FROM node:22-alpine AS production
WORKDIR /app
ARG SITE_URL=http://localhost:3000
# metadataBase (OG/canonical) читает SITE_URL в рантайме —
# дублируем его и в финальный образ.
ENV SITE_URL=$SITE_URL
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001
# Три слагаемых standalone-запуска — те же шаги, что руками в главе 16:
# server.js + урезанный node_modules, клиентские бандлы, статика public.
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public
USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# /robots.txt — статический маршрут: проверяет живость Next-сервера,
# не дёргая API при каждой пробе.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/robots.txt || exit 1
CMD ["node", "server.js"]
