# Глава 14. Тестирование компонентов: систематизация

## Цель главы

Собрать всё, что мы узнали о тестах по дороге (главы 01, 06, 08, 10),
в цельную картину, дописать недостающие тесты (Pagination, Price,
optimistic-корзина) — и разобрать настоящий плавающий баг, который мы
поймали в своих же тестах.

## Пирамида тестов фронтенда

```
        ▲  E2E (Playwright, глава 15): мало, медленно, максимум уверенности
       ▲▲  Компонентные (RTL): поведение компонента с моками границ
   ▲▲▲▲▲▲  Юнит (Vitest): чистые функции — formatPrice, formatDate
```

Чем выше — тем дороже писать и поддерживать. Наш расклад: юниты для
`lib/format`, компонентные для интерактивных клиентских компонентов,
один e2e-сценарий «путь покупателя» в главе 15. **Async server components
юнитами не тестируем** — для них jsdom бесполезен (нужны серверный рантайм,
кэш, сеть) — это работа e2e.

## Конфигурация: что у нас уже есть

`vitest.config.ts` из главы 01 (+`globals` из главы 06):

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'jsdom',     // эмуляция DOM в Node
    globals: true,            // глобальный afterEach -> auto-cleanup RTL
    setupFiles: ['./vitest.setup.ts'], // матчеры jest-dom
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
```

## Философия RTL: тестируй как пользователь

React Testing Library намеренно не даёт доступа к state и пропсам. Запросы —
в порядке приоритета: `getByRole` (как видит скринридер), `getByLabelText`
(формы), `getByText`. Никаких `container.querySelector('.my-class')` —
классы меняются при рефакторинге вёрстки, роли и тексты — только при смене
поведения.

Это окупилось мгновенно: тесты `AuthForm` находят кнопку «Войти» по роли
и тексту — можно переверстать форму целиком, тесты не моргнут.

## Новые тесты

### Price — интеграция с formatPrice

```tsx
it('рендерит цену из копеек с символом рубля', () => {
  render(<Price kopecks={8_990_000} />);
  // Между цифрами — неразрывные пробелы Intl, поэтому регулярка с «.»
  expect(screen.getByText(/89.900.₽/)).toBeInTheDocument();
});
```

### Pagination — серверный, но синхронный

`Pagination` — server component без `async` — рендерится в jsdom как обычный:

```tsx
it('строит ссылки, сохраняя остальные query-параметры', () => {
  render(
    <Pagination
      page={1}
      pages={3}
      searchParams={{ category: 'laptops', search: 'pro', page: '1' }}
    />,
  );

  expect(screen.getByRole('link', { name: '2' })).toHaveAttribute(
    'href',
    '/products?category=laptops&search=pro&page=2',
  );
});

it('текущая страница — не ссылка и помечена aria-current', () => {
  render(<Pagination page={2} pages={3} searchParams={{}} />);

  expect(screen.queryByRole('link', { name: '2' })).not.toBeInTheDocument();
  expect(screen.getByText('2')).toHaveAttribute('aria-current', 'page');
});
```

Заодно тест зафиксировал доступность: текущая страница — `aria-current`,
а не просто другой цвет.

### CartItems — optimistic под микроскопом

Самое интересное: как протестировать «обновился мгновенно, не дожидаясь
сервера»? Сделать сервер **управляемым** — промис, который резолвим вручную:

```tsx
it('показывает новое количество мгновенно, не дожидаясь сервера', async () => {
  // Управляемый промис: «сервер думает», пока мы не разрешим его сами.
  let finishServer!: (value: Cart) => void;
  vi.mocked(updateCartItem).mockImplementation(
    () =>
      new Promise<Cart>((resolve) => {
        finishServer = resolve;
      }),
  );
  const user = userEvent.setup();
  render(<CartItems initialCart={cart} />);

  await user.click(
    screen.getByRole('button', { name: /Увеличить количество/ }),
  );

  // Количество уже 2, хотя сервер ещё не ответил.
  await waitFor(() => expect(screen.getByText('2')).toBeInTheDocument());
  expect(updateCartItem).toHaveBeenCalledWith('i1', 2);
  expect(setCount).not.toHaveBeenCalled();

  // Завершаем «серверный» запрос, чтобы висящий transition
  // не утёк в следующие тесты.
  finishServer({ /* корзина с qty 2 */ });
  await waitFor(() => expect(setCount).toHaveBeenCalledWith(2));
});
```

Откат при ошибке — зеркальный тест: `mockRejectedValue` → алерт с текстом
ошибки → `waitFor` дожидается, пока количество вернётся к 1 → бейдж не
трогали.

## Разбор полётов: как мы поймали утечку транзишена

Первая версия теста выше «вешала сервер» промисом, который не резолвится
никогда: `mockReturnValue(new Promise(() => {}))`. Сам тест проходил, а вот
**следующий** тест в том же файле — мистически падал: optimistic-состояние
не откатывалось, `isPending` застревал в `true`.

Дебаг по учебнику:

1. **Минимальная репродукция.** Отдельный файл: `useOptimistic` +
   `useTransition` + reject + такой же catch. Один тест — **проходит**.
   Значит, React и jsdom ни при чём.
2. **Сужение различий.** Добавляем в репродукцию userEvent, мок-модуль,
   `setError(null)` — всё ещё проходит. Остаётся одно отличие: в боевом
   файле перед падающим тестом есть тест с вечно висящим промисом.
3. **Гипотеза.** RTL размонтирует компонент после теста, но незавершённый
   async-transition остаётся жить в недрах React и влияет на обработку
   следующих транзишенов в том же процессе.
4. **Проверка.** Заменяем вечный промис управляемым и резолвим его в конце
   теста — все тесты зелёные. Гипотеза подтверждена.

Мораль на будущее: **тест не должен оставлять незавершённых транзишенов**.
«Подвесить сервер навсегда» — заманчивый трюк, но точка подвеса должна быть
разрешена до конца теста.

## Шпаргалка по мокам

| Что мокаем | Как | Где видели |
|---|---|---|
| Server actions | `vi.mock('@/lib/actions/cart', () => ({ addToCart: vi.fn() }))` | главы 08, 10, 14 |
| Хуки next/navigation | `vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }))` | глава 06 |
| Свой контекст | `vi.mock('@/lib/cart-context', () => ({ useCart: () => ({ count: 0, setCount }) }))` | главы 08, 14 |
| Время (debounce) | `vi.useFakeTimers()` + `fireEvent` (не userEvent!) | глава 06 |
| Медленный сервер | управляемый промис с внешним `resolve` | глава 14 |

`vi.mocked(fn)` — типобезопасная обёртка: TypeScript знает, что это мок,
и подсказывает `mockResolvedValue` с правильным типом.

## Запуск

```bash
npm run test         # одноразовый прогон (CI-режим): все тесты зелёные
                     # (точное число растёт с каждой главой)
npm run test:watch   # вотчер для TDD: перезапуск при сохранении
npx vitest run src/components/cart   # только часть дерева
```

## Что мы узнали

- Пирамида: юниты для функций, RTL для клиентских компонентов, e2e для
  async server components и сквозных сценариев.
- RTL-запросы по ролям и тексту переживают рефакторинг вёрстки и заодно
  проверяют доступность (`aria-current` в Pagination).
- Optimistic UI тестируется управляемым промисом: проверка «до ответа
  сервера» и «после».
- Висящий async-transition утекает между тестами файла — управляемые
  промисы обязаны завершаться.
- Систематический дебаг: минимальная репродукция → сужение различий →
  гипотеза → проверка.

## Документация

- Vitest: <https://vitest.dev/guide/>
- Testing Library: <https://testing-library.com/docs/react-testing-library/intro/>
- Приоритет запросов RTL: <https://testing-library.com/docs/queries/about#priority>
- user-event: <https://testing-library.com/docs/user-event/intro>
