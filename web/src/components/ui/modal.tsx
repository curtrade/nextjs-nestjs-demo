'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';

// Модалка intercepting-маршрута. Закрытие — строго router.back():
// модалка живёт на URL товара, и только «назад» возвращает на каталог
// с сохранённым состоянием (скролл, фильтры).
export function Modal({ children }: { children: ReactNode }) {
  const router = useRouter();
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') router.back();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [router]);

  const onOverlayClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === overlayRef.current) router.back();
    },
    [router],
  );

  return (
    <div
      ref={overlayRef}
      onClick={onOverlayClick}
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    >
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-6 shadow-xl">
        <button
          type="button"
          aria-label="Закрыть"
          onClick={() => router.back()}
          className="absolute top-4 right-4 text-2xl leading-none text-zinc-400 transition-colors hover:text-zinc-900"
        >
          ×
        </button>
        {children}
      </div>
    </div>
  );
}
