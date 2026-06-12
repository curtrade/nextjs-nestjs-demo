import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Price } from './price';

describe('Price', () => {
  it('рендерит цену из копеек с символом рубля', () => {
    render(<Price kopecks={8_990_000} />);
    // Между цифрами — неразрывные пробелы Intl, поэтому регулярка с «.»
    expect(screen.getByText(/89.900.₽/)).toBeInTheDocument();
  });

  it('пробрасывает className', () => {
    render(<Price kopecks={100} className="font-bold" />);
    expect(screen.getByText(/₽/)).toHaveClass('font-bold');
  });
});
