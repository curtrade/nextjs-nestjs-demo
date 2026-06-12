import type { Metadata } from 'next';
import { getCategories } from '@/lib/api/categories';
import { getProducts, type ProductsQuery } from '@/lib/api/products';
import { parsePage } from '@/lib/parse-page';
import { Filters } from '@/components/catalog/filters';
import { Pagination } from '@/components/catalog/pagination';
import { SearchInput } from '@/components/catalog/search-input';
import { ProductGrid } from '@/components/product/product-grid';

export const metadata: Metadata = {
  title: 'Каталог',
};

const SORTS = ['newest', 'price_asc', 'price_desc'] as const;

type CatalogSearchParams = {
  search?: string;
  category?: string;
  sort?: string;
  page?: string;
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<CatalogSearchParams>;
}) {
  const params = await searchParams;

  // searchParams приходят из URL и не заслуживают доверия — нормализуем.
  const sort = SORTS.includes(params.sort as (typeof SORTS)[number])
    ? (params.sort as ProductsQuery['sort'])
    : undefined;
  const page = parsePage(params.page);

  const [data, categories] = await Promise.all([
    getProducts({
      search: params.search,
      category: params.category,
      sort,
      page,
    }),
    getCategories(),
  ]);

  return (
    <div className="py-4">
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Каталог</h1>

      <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="md:max-w-sm md:flex-1">
          <SearchInput />
        </div>
        <Filters categories={categories} />
      </div>

      <p className="mb-4 text-sm text-zinc-500">Найдено: {data.total}</p>

      <ProductGrid products={data.items} />

      <Pagination page={data.page} pages={data.pages} searchParams={params} />
    </div>
  );
}
