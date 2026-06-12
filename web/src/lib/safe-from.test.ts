import { describe, expect, it } from 'vitest';
import { safeFrom } from './safe-from';

describe('safeFrom', () => {
  it('пропускает внутренний путь', () => {
    expect(safeFrom('/account/orders')).toBe('/account/orders');
  });

  it('пропускает внутренний путь с query', () => {
    expect(safeFrom('/products?page=2')).toBe('/products?page=2');
  });

  it('отклоняет абсолютный URL', () => {
    expect(safeFrom('https://evil.com')).toBeNull();
  });

  it('отклоняет протокол-относительный URL //', () => {
    expect(safeFrom('//evil.com')).toBeNull();
  });

  it('отклоняет backslash-обход /\\ (браузер читает его как //)', () => {
    expect(safeFrom('/\\evil.com')).toBeNull();
  });

  it('отклоняет не-строку', () => {
    expect(safeFrom(null)).toBeNull();
  });

  it('отклоняет пустую строку', () => {
    expect(safeFrom('')).toBeNull();
  });
});
