'use client';

import { useEffect } from 'react';

// Error boundary маршрутов: ловит ошибки рендера страниц,
// сохраняя layout (шапка и подвал продолжают работать).
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // В реальном проекте здесь отправка в Sentry/мониторинг.
    console.error(error);
  }, [error]);

  return (
    <div className="py-20 text-center">
      <h1 className="text-3xl font-bold tracking-tight">Что-то пошло не так</h1>
      <p className="mt-3 text-zinc-600">
        Не получилось загрузить данные. Попробуйте ещё раз — обычно помогает.
      </p>
      {error.digest && (
        <p className="mt-2 text-xs text-zinc-400">Код ошибки: {error.digest}</p>
      )}
      <button
        type="button"
        onClick={reset}
        className="mt-8 rounded-full bg-teal-600 px-8 py-3 font-medium text-white transition-colors hover:bg-teal-700"
      >
        Попробовать снова
      </button>
    </div>
  );
}
