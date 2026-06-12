'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const DEBOUNCE_MS = 300;

export function SearchInput() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(searchParams.get('search') ?? '');
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Несработавший таймер не должен пережить размонтирование.
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const next = event.target.value;
    setValue(next);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      const params = new URLSearchParams(searchParams);
      if (next) {
        params.set('search', next);
      } else {
        params.delete('search');
      }
      // Новый поиск — всегда с первой страницы.
      params.delete('page');
      router.replace(`/products?${params.toString()}`);
    }, DEBOUNCE_MS);
  }

  return (
    <input
      type="search"
      value={value}
      onChange={onChange}
      placeholder="Поиск по каталогу…"
      aria-label="Поиск по каталогу"
      className="w-full rounded-full border border-zinc-300 bg-white px-5 py-2.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
    />
  );
}
