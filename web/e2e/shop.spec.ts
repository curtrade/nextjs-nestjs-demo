import { expect, test } from '@playwright/test';

// Сквозной путь покупателя: каталог → поиск → quick view → корзина →
// регистрация → оформление заказа. Прогон требует запущенного API
// со свежим сидом (npx prisma db seed в api/).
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

  // В корзине лежит наш товар.
  await page.goto('/cart');
  await expect(page.getByRole('link', { name: 'AeroBook 14' })).toBeVisible();

  // Гостя оформление отправляет на логин (proxy + checkout-редирект).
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

test('quick view открывается модалкой и закрывается по Esc', async ({
  page,
}) => {
  await page.goto('/products');

  // На первой странице каталога 12 новейших товаров — смартфон Nova X Pro
  // туда не попадает, сначала находим его поиском.
  await page.getByRole('searchbox').fill('Nova');
  await expect(page.getByText('Найдено: 1')).toBeVisible();

  await page.getByRole('link', { name: /Nova X Pro/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('heading', { name: 'Nova X Pro' }),
  ).toBeVisible();
  // URL сменился на страницу товара, хотя мы «остались» в каталоге.
  await expect(page).toHaveURL(/\/products\/nova-x-pro/);

  // Esc = router.back(): модалка закрыта, URL вернулся к каталогу с поиском.
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/products\?search=Nova/);

  // А прямой заход по тому же URL — полная страница, не модалка.
  await page.goto('/products/nova-x-pro');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Nova X Pro' }),
  ).toBeVisible();
  // Стриминг: отзывы достримливаются после открытия страницы (~800 мс).
  await expect(page.getByRole('heading', { name: 'Отзывы' })).toBeVisible();
});
