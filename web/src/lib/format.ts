// API хранит цены в копейках (integer), чтобы избежать ошибок
// округления float. Перевод в рубли происходит только на отображении.
export function formatPrice(kopecks: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(kopecks / 100);
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long' }).format(
    new Date(iso),
  );
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'В обработке',
};

export function formatOrderStatus(status: string): string {
  return ORDER_STATUS_LABELS[status] ?? status;
}
