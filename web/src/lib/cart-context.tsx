'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

interface CartContextValue {
  count: number;
  setCount: (count: number) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [count, setCountState] = useState(0);
  // Гонка: пока медленный mount-fetch «думает», пользователь мог успеть
  // добавить товар — запоздавший ответ не должен перетереть свежее
  // значение из action. Флаг в ref: его изменение не требует ререндера.
  const hasFreshValue = useRef(false);

  const setCount = useCallback((value: number) => {
    hasFreshValue.current = true;
    setCountState(value);
  }, []);

  // При первой загрузке узнаём количество у BFF-эндпоинта /api/cart.
  // Дальше значение обновляют server actions через setCount (глава 08).
  useEffect(() => {
    let cancelled = false;
    fetch('/api/cart')
      .then((res) => (res.ok ? res.json() : null))
      .then((cart: { totalQuantity: number } | null) => {
        if (!cancelled && !hasFreshValue.current && cart) {
          setCountState(cart.totalQuantity);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(() => ({ count, setCount }), [count, setCount]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart вне CartProvider');
  return ctx;
}
