import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Pagination } from './pagination';

describe('Pagination', () => {
  it('не рендерится, когда страница одна', () => {
    const { container } = render(
      <Pagination page={1} pages={1} searchParams={{}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('строит ссылки, сохраняя остальные query-параметры', () => {
    render(
      <Pagination
        page={1}
        pages={3}
        searchParams={{ category: 'laptops', search: 'pro', page: '1' }}
      />,
    );

    expect(screen.getByRole('link', { name: '2' })).toHaveAttribute(
      'href',
      '/products?category=laptops&search=pro&page=2',
    );
    expect(screen.getByRole('link', { name: '3' })).toHaveAttribute(
      'href',
      '/products?category=laptops&search=pro&page=3',
    );
  });

  it('текущая страница — не ссылка и помечена aria-current', () => {
    render(<Pagination page={2} pages={3} searchParams={{}} />);

    expect(screen.queryByRole('link', { name: '2' })).not.toBeInTheDocument();
    expect(screen.getByText('2')).toHaveAttribute('aria-current', 'page');
  });
});
