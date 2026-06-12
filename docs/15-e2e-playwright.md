# Глава 15. E2E-тесты: Playwright

## Цель главы

Закрыть вершину пирамиды тестов: два сквозных сценария в настоящем браузере —
полный путь покупателя (поиск → quick view → корзина → регистрация → заказ)
и поведение модалки. Это единственный вид тестов, который проверяет наши
async server components, стриминг, cookies и редиректы разом.

## Зачем e2e, когда есть 24 юнита

Юниты главы 14 проверяют детали в изоляции, подменяя всё серверное моками.
Никакой юнит не ответит на вопрос «а заказ-то оформляется?»: для этого нужны
настоящие Next-сервер, NestJS, SQLite, cookies, редиректы и браузер. E2E
проверяет систему целиком — поэтому их мало (дорогие и медленные), но они
страхуют самое ценное: деньги (checkout) и ключевую механику UI (модалка).

## Установка и конфигурация

```bash
npm i -D @playwright/test
npx playwright install chromium    # скачивает браузер (~113 МБ)
```

(Официальная команда — с флагом `--with-deps`, который доустанавливает
системные библиотеки; на обычном десктопном Linux они уже есть, и флаг
не нужен — он требует sudo.)

`web/playwright.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // Стриминг отзывов добавляет ~800 мс — щедрые таймауты надёжнее.
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Playwright сам поднимет Next (или переиспользует уже запущенный).
  // NestJS API на :3001 должен быть запущен заранее — см. главу 15.
  webServer: {
    command: 'npm run dev',
    port: 3000,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
```

Ключевые решения:

- **`webServer`** — Playwright сам запускает `npm run dev` и ждёт порт 3000;
  `reuseExistingServer` позволяет гонять тесты, пока dev-сервер уже открыт
  у вас в соседнем терминале.
- **API не входит в webServer** — его поднимаем заранее (`npm run start:dev`
  в `api/`). Перед прогоном полезно пересеять БД для предсказуемости:
  `cd api && npx prisma db seed`.
- `testDir: './e2e'` отделяет e2e от юнитов: Vitest смотрит только в
  `src/**/*.test.*`, Playwright — только в `e2e/`.
- Скрипт: `"test:e2e": "playwright test"`.

## Сценарий 1: путь покупателя

`web/e2e/shop.spec.ts` (фрагменты с комментариями):

```ts
test('покупатель находит товар и оформляет заказ', async ({ page }) => {
  await page.goto('/products');

  // Поиск с debounce: вводим запрос, ждём отфильтрованный результат.
  await page.getByRole('searchbox').fill('AeroBook');
  await expect(page.getByText('Найдено: 1')).toBeVisible();

  // Клик по карточке из каталога перехватывается модалкой quick view.
  await page.getByRole('link', { name: /AeroBook 14/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  // Добавляем в корзину прямо из модалки; бейдж в шапке обновляется.
  await dialog.getByRole('button', { name: 'В корзину' }).click();
  await expect(dialog.getByText('Добавлено в корзину')).toBeVisible();
  await expect(page.getByLabel('товаров: 1')).toBeVisible();

  // Гостя оформление отправляет на логин (proxy + checkout-редирект).
  await page.goto('/cart');
  await page.getByRole('button', { name: 'Оформить заказ' }).click();
  await expect(page).toHaveURL(/\/login/);

  // Регистрируемся уникальным email.
  await page.getByRole('link', { name: 'Зарегистрироваться' }).click();
  await page.getByLabel('Имя').fill('E2E Тестов');
  await page.getByLabel('Email').fill(`e2e+${Date.now()}@test.dev`);
  await page.getByLabel('Пароль').fill('Password123');
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
  await expect(page).toHaveURL(/\/account\/orders/);

  // Корзина пережила регистрацию (cartId-cookie на месте) — оформляем.
  await page.goto('/cart');
  await page.getByRole('button', { name: 'Оформить заказ' }).click();

  // Мы на странице заказа: позиция и статус на месте, бейдж обнулился.
  await expect(page).toHaveURL(/\/account\/orders\/.+/);
  await expect(page.getByRole('heading', { name: /Заказ от/ })).toBeVisible();
  await expect(page.getByText('AeroBook 14')).toBeVisible();
  await expect(page.getByText('В обработке')).toBeVisible();
  await expect(page.getByLabel(/товаров:/)).toBeHidden();
});
```

Приёмы:

- **Локаторы по ролям** — та же философия, что в RTL: `getByRole('searchbox')`,
  `getByLabel('Имя')`. Тест читается как сценарий мануального тестировщика
  и не зависит от классов.
- **Уникальный email** `e2e+${Date.now()}@test.dev` — тест можно гонять
  многократно без чистки базы: 409 «email занят» не случится.
- **Автоожидания.** `expect(...).toBeVisible()` сам ждёт до таймаута:
  debounce поиска (300 мс), 800-миллисекундный стриминг отзывов и сетевые
  паузы не требуют ни одного `waitForTimeout`.
- Один тест проверил походя ВСЮ связку глав 06–11: debounce и searchParams,
  intercepting-модалку, server actions корзины, бейдж из контекста, proxy,
  register с redirect, checkout с удалением cookie и `CartBadgeSync`.

## Сценарий 2: контракт модалки

```ts
// Поиском — потому что на первой странице каталога только 12 новейших.
await page.getByRole('searchbox').fill('Nova');
await expect(page.getByText('Найдено: 1')).toBeVisible();

await page.getByRole('link', { name: /Nova X Pro/ }).click();
await expect(page.getByRole('dialog')).toBeVisible();
// URL сменился на страницу товара, хотя мы «остались» в каталоге.
await expect(page).toHaveURL(/\/products\/nova-x-pro/);

// Esc = router.back(): модалка закрыта, URL вернулся к каталогу с поиском.
await page.keyboard.press('Escape');
await expect(page.getByRole('dialog')).toBeHidden();
await expect(page).toHaveURL(/\/products\?search=Nova/);

// А прямой заход по тому же URL — полная страница, не модалка.
await page.goto('/products/nova-x-pro');
await expect(page.getByRole('dialog')).toBeHidden();
await expect(
  page.getByRole('heading', { level: 1, name: 'Nova X Pro' }),
).toBeVisible();
```

Это исполняемая спецификация главы 11: soft navigation → модалка,
Esc → back с сохранением поиска в URL, hard navigation → полная страница.
Кстати, первая версия теста кликала по Nova X Pro без поиска и падала:
на первой странице каталога этого товара нет. E2E честно поймал то, о чём
юниты и не подозревают, — пагинацию.

## Запуск

```bash
# терминал 1: API (если ещё не запущен)
cd api && npx prisma db seed && npm run start:dev

# терминал 2:
cd web && npm run test:e2e
# Running 2 tests using 1 worker
#   ✓  покупатель находит товар и оформляет заказ (9.0s)
#   ✓  quick view открывается модалкой и закрывается по Esc (5.5s)
#   2 passed (16.3s)
```

Полезное при падениях: `npx playwright test --ui` — пошаговый просмотр
с таймлайном; `trace: 'on-first-retry'` пишет трейс провалившегося прогона
(`npx playwright show-trace …`). Артефакты (`test-results/`,
`playwright-report/`) добавлены в `.gitignore`.

В CI это запускается так же: поднять API → `playwright test` (плюс
`npx playwright install --with-deps chromium` на чистой машине). Оставим
настройку CI за рамками учебника.

## Что мы узнали

- E2E — единственный уровень, где проверяются async server components,
  cookies, редиректы и стриминг как единое целое.
- `webServer` в конфиге избавляет от ручного запуска Next; API и сид БД —
  предусловие прогона.
- Локаторы по ролям + автоожидания = ни одного «sleep» даже при debounce
  и 800-мс стриминге.
- Уникальные данные (`Date.now()` в email) делают тест повторяемым.
- Два теста закрыли сквозную функциональность десяти глав.

## Документация

- Playwright: <https://playwright.dev/docs/intro>
- Локаторы: <https://playwright.dev/docs/locators>
- webServer: <https://playwright.dev/docs/test-webserver>
- Playwright в Next.js: <https://nextjs.org/docs/app/guides/testing/playwright>
