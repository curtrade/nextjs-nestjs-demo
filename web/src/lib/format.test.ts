import { describe, expect, it } from 'vitest';
import { formatPrice } from './format';

// Intl вставляет неразрывные пробелы (U+00A0, U+202F) —
// нормализуем их в обычные, чтобы тест не зависел от версии ICU.
function normalize(value: string): string {
  return value.replace(/[  ]/g, ' ');
}

describe('formatPrice', () => {
  it('форматирует копейки в рубли с символом ₽', () => {
    const result = normalize(formatPrice(8_990_000));
    expect(result).toContain('89 900');
    expect(result).toContain('₽');
  });

  it('округляет до целых рублей без копеек', () => {
    const result = normalize(formatPrice(129_950));
    // 129 950 копеек = 1 299,50 ₽ → округление до 1 300 ₽
    expect(result).toContain('1 300');
    expect(result).not.toContain(',');
  });

  it('форматирует ноль', () => {
    expect(normalize(formatPrice(0))).toContain('0');
  });
});
