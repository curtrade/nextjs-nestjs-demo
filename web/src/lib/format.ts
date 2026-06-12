// API хранит цены в копейках (integer), чтобы избежать ошибок
// округления float. Перевод в рубли происходит только на отображении.
// Круглые цены показываем без «,00», некруглые — с копейками:
// молчаливое округление исказило бы сумму.
export function formatPrice(kopecks: number): string {
  const digits = kopecks % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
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
