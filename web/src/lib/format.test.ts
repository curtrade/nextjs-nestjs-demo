import { describe, expect, it } from 'vitest';
import { formatDate, formatOrderStatus, formatPrice } from './format';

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

  it('круглая цена показывается без копеек', () => {
    const result = normalize(formatPrice(129_900));
    expect(result).toContain('1 299');
    expect(result).not.toContain(',');
  });

  it('некруглая цена показывает копейки, а не молча округляется', () => {
    const result = normalize(formatPrice(129_950));
    // 129 950 копеек = 1 299,50 ₽ — округление исказило бы сумму
    expect(result).toContain('1 299,50');
  });

  it('форматирует ноль', () => {
    expect(normalize(formatPrice(0))).toContain('0');
  });
});

describe('formatDate', () => {
  it('превращает ISO-строку в русскую дату', () => {
    const result = normalize(formatDate('2026-06-12T10:00:00.000Z'));
    expect(result).toContain('12');
    expect(result).toContain('июня');
    expect(result).toContain('2026');
  });
});

describe('formatOrderStatus', () => {
  it('переводит известный статус', () => {
    expect(formatOrderStatus('pending')).toBe('В обработке');
  });

  it('неизвестный статус отдаёт как есть', () => {
    expect(formatOrderStatus('shipped')).toBe('shipped');
  });
});
