'use client';

// Последний рубеж: ловит ошибки САМОГО корневого layout. Заменяет его
// целиком, поэтому обязан рендерить <html> и <body>. Tailwind-классов
// здесь может не быть (стили подключал упавший layout) — инлайн-стили.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ru">
      <body
        style={{
          fontFamily: 'system-ui, sans-serif',
          display: 'grid',
          placeItems: 'center',
          minHeight: '100vh',
          margin: 0,
          background: '#fafafa',
          color: '#18181b',
        }}
      >
        <div style={{ textAlign: 'center', padding: 24 }}>
          <h1 style={{ fontSize: 28, margin: 0 }}>Приложение сломалось</h1>
          <p style={{ color: '#52525b', marginTop: 12 }}>
            Ошибка в корневом layout — не отрисовалась даже шапка.
            {error.digest ? ` Код: ${error.digest}` : ''}
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              marginTop: 24,
              padding: '12px 32px',
              borderRadius: 9999,
              border: 'none',
              background: '#0d9488',
              color: '#fff',
              fontSize: 16,
              cursor: 'pointer',
            }}
          >
            Перезагрузить
          </button>
        </div>
      </body>
    </html>
  );
}
