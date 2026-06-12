# Глава 09. Optimistic UI: корзина, которая не ждёт

## Цель главы

Убрать «заморозку» корзины из главы 08: клик по «+» меняет количество
**мгновенно**, сервер догоняет в фоне, а при ошибке интерфейс честно
откатывается. Инструмент — хук `useOptimistic` из React 19.

## Проблема: UI ждёт сервер

В главе 08 каждое нажатие степпера выглядело так: клик → `isPending = true`,
кнопки заблокированы → сервер ответил (~100–300 мс, а в плохой сети и больше) →
интерфейс обновился. Технически честно, по ощущениям — «подвисает».

А ведь мы *знаем*, каким будет результат в 99% случаев: нажал «+» — количество
стало на единицу больше. Идея optimistic UI: **показать ожидаемый результат
сразу**, а серверный ответ использовать как подтверждение (или повод откатить).

## useOptimistic шаг за шагом

```tsx
const [optimisticItems, dispatchOptimistic] = useOptimistic(
  cart.items,        // базовое (подтверждённое) состояние
  applyOptimistic,   // reducer: как применить «обещание» к базе
);
```

Хук возвращает «наложенную» версию состояния:

- пока ничего не происходит, `optimisticItems === cart.items`;
- после `dispatchOptimistic(action)` — это `applyOptimistic(cart.items, action)`:
  база + ещё не подтверждённые изменения;
- когда transition завершается, наложение **исчезает само**: если мы успели
  обновить базу (`setCart`) — видна новая база; если нет (ошибка) — старая.
  Откат при ошибке достаётся бесплатно.

Reducer описывает оба наших «обещания» (`src/components/cart/cart-items.tsx`):

```tsx
type OptimisticAction =
  | { type: 'update'; itemId: string; quantity: number }
  | { type: 'remove'; itemId: string };

// Reducer: как мгновенно изменить список, не дожидаясь сервера.
function applyOptimistic(
  items: CartItem[],
  action: OptimisticAction,
): CartItem[] {
  switch (action.type) {
    case 'update':
      return items.map((item) =>
        item.id === action.itemId
          ? { ...item, quantity: action.quantity }
          : item,
      );
    case 'remove':
      return items.filter((item) => item.id !== action.itemId);
  }
}
```

Чистая функция без сетевых вызовов — её легко читать и легко тестировать
(сделаем в главе 14).

## Связка с useTransition

Сердце компонента — функция `mutate`:

```tsx
function mutate(optimistic: OptimisticAction, action: () => Promise<Cart>) {
  setError(null);
  startTransition(async () => {
    // 1. Мгновенно показываем ожидаемый результат…
    dispatchOptimistic(optimistic);
    try {
      // 2. …и просим сервер сделать по-настоящему.
      const next = await action();
      // 3. Успех: фиксируем серверную истину как базовое состояние.
      setCart(next);
      setCount(next.totalQuantity);
    } catch (e) {
      // 4. Ошибка: setCart не вызван — после завершения transition
      //    React сам откатит optimistic-состояние к cart.items.
      setError(
        e instanceof Error ? e.message : 'Не удалось обновить корзину',
      );
    }
  });
}
```

**Почему обязательно внутри `startTransition`?** Время жизни optimistic-наложения
привязано к transition: «держи изменение видимым, пока идёт асинхронная
работа». Вызов `dispatchOptimistic` вне transition — ошибка React
(«An optimistic state update occurred outside a transition or action») —
наложение мгновенно исчезнет.

Обработчики кнопок теперь передают и «обещание», и действие:

```tsx
onClick={() =>
  mutate(
    { type: 'update', itemId: item.id, quantity: item.quantity + 1 },
    () => updateCartItem(item.id, item.quantity + 1),
  )
}
```

Заметьте, что́ исчезло по сравнению с главой 08: `disabled={isPending}` на
степперах и «Удалить». Блокировать кнопки больше незачем — состояние и так
уже обновилось. Можно кликать «+» три раза подряд: каждый вызов наслаивается
(React применяет reducer к актуальной базе), а серверные actions выполняются
по очереди.

## Итоги — тоже оптимистичные

Сумма и количество в блоке «Итого» в главе 08 приходили от сервера
(`cart.totalPrice`). Если список обновляется мгновенно, а итог — с задержкой,
получится рассинхрон. Поэтому итоги пересчитываем от optimistic-состояния:

```tsx
// Итоги считаем от optimistic-состояния, чтобы они менялись синхронно
// со списком. Сервер пересчитает по-своему — придёт в setCart.
const totalQuantity = optimisticItems.reduce(
  (sum, item) => sum + item.quantity,
  0,
);
const totalPrice = optimisticItems.reduce(
  (sum, item) => sum + item.product.price * item.quantity,
  0,
);
```

Это **предварительный показ**, а не бухгалтерия: источником истины остаётся
сервер, чей пересчёт приедет в `setCart` и заменит наш. Бейдж в шапке
обновляем по-прежнему из ответа action (`setCount(next.totalQuantity)`) —
он живёт вне этого компонента, и пусть показывает только подтверждённое.

## useOptimistic vs useActionState

Два хука из одной семьи, разное назначение:

- **`useOptimistic`** — когда важна мгновенная реакция на мутацию *данных,
  которые уже на экране* (список, счётчик, лайк). Наш случай.
- **`useActionState`** — обёртка формы вокруг action: хранит «последний
  результат» (например, ошибку валидации) и pending-флаг. Идеален для форм
  логина/регистрации — увидим в главе 10.

Они не конкуренты: форма может использовать `useActionState`, а список рядом —
`useOptimistic`.

## Границы применимости

Optimistic UI уместен, когда:

- результат **предсказуем** (изменить количество, удалить строку, поставить
  лайк) — мы умеем посчитать его локально;
- операция **почти всегда успешна**, а откат — редкое событие;
- стоимость ошибки невелика (увидеть на секунду неверное количество — ок).

Не подходит: оплата, оформление заказа (глава 10 сделает checkout без
оптимизма — там важно дождаться сервера), любые операции с непредсказуемым
результатом (поиск) или высокой ценой ложного успеха.

## Проверка

```bash
npm run test   # 10 passed — тесты главы 08 не сломались
npm run dev
```

Руками: `/cart` → быстро кликните «+» несколько раз — счётчик и итог меняются
без малейшей задержки. Остановите API (`Ctrl+C` в его терминале) и попробуйте
изменить количество: число изменится мгновенно, а через секунду **откатится**,
и появится сообщение об ошибке. Это и есть весь контракт optimistic UI
в одном эксперименте.

## Что мы узнали

- `useOptimistic(base, reducer)` — наложение «обещанных» изменений поверх
  подтверждённого состояния; откат при ошибке автоматический (просто не
  обновляйте базу).
- `dispatchOptimistic` работает только внутри transition — время жизни
  наложения привязано к нему.
- Производные значения (итоги) считаем от optimistic-состояния, истина —
  за сервером.
- Optimistic UI — для предсказуемых, почти всегда успешных, дешёвых при
  откате операций; для checkout и оплат — обычный pending.

## Документация

- useOptimistic: <https://react.dev/reference/react/useOptimistic>
- useTransition: <https://react.dev/reference/react/useTransition>
- useActionState: <https://react.dev/reference/react/useActionState>
