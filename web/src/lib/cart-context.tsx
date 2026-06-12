'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

interface CartContextValue {
  count: number;
  setCount: (count: number) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);

  // При первой загрузке узнаём количество у BFF-эндпоинта /api/cart.
  // Дальше значение обновляют server actions через setCount (глава 08).
  useEffect(() => {
    let cancelled = false;
    fetch('/api/cart')
      .then((res) => (res.ok ? res.json() : null))
      .then((cart: { totalQuantity: number } | null) => {
        if (!cancelled && cart) setCount(cart.totalQuantity);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <CartContext.Provider value={{ count, setCount }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart вне CartProvider');
  return ctx;
}
