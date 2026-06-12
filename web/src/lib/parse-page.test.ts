import { describe, expect, it } from 'vitest';
import { parsePage } from './parse-page';

describe('parsePage', () => {
  it('без параметра — первая страница', () => {
    expect(parsePage(undefined)).toBe(1);
  });

  it('обычный номер страницы проходит', () => {
    expect(parsePage('7')).toBe(7);
  });

  it('дробное число не проходит (API ждёт целое)', () => {
    expect(parsePage('2.5')).toBe(1);
  });

  it('ноль и отрицательные не проходят', () => {
    expect(parsePage('0')).toBe(1);
    expect(parsePage('-3')).toBe(1);
  });

  it('гигантское число не проходит (переполняет skip в БД)', () => {
    expect(parsePage('1e99')).toBe(1);
  });

  it('не-число не проходит', () => {
    expect(parsePage('abc')).toBe(1);
  });
});
