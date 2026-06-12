// API хранит цены в копейках (integer), чтобы избежать ошибок
// округления float. Перевод в рубли происходит только на отображении.
export function formatPrice(kopecks: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(kopecks / 100);
}
