// Открытый редирект — классическая дыра: «from» из URL пускаем
// только на собственные внутренние пути.
// Второй символ проверяем и на «\»: WHATWG-парсер браузера приравнивает
// backslash к slash, поэтому «/\evil.com» — это «//evil.com»,
// протокол-относительный переход на чужой домен.
export function safeFrom(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return /^\/(?![/\\])/.test(value) ? value : null;
}
