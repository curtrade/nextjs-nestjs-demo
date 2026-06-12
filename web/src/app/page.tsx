import Link from 'next/link';
import { getCategories } from '@/lib/api/categories';
import { getProducts } from '@/lib/api/products';
import { ProductGrid } from '@/components/product/product-grid';

export default async function HomePage() {
  // Запросы независимы — запускаем параллельно, а не цепочкой await.
  const [categories, newest] = await Promise.all([
    getCategories(),
    getProducts({ limit: 8 }),
  ]);

  return (
    <div className="space-y-12 py-4">
      <section className="py-6">
        <p className="mb-3 text-sm font-semibold tracking-widest text-teal-600 uppercase">
          Учебный магазин
        </p>
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-balance">
          Электроника, на которой мы учим Next.js
        </h1>
        <p className="mt-4 max-w-xl text-lg text-zinc-600">
          Каталог и цены — демо-данные из NestJS API. Всё, что вы видите,
          отрендерено на сервере.
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold tracking-tight">Категории</h2>
        <div className="flex flex-wrap gap-3">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/products?category=${category.slug}`}
              className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm font-medium transition-colors hover:border-teal-600 hover:text-teal-700"
            >
              {category.name}
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-2xl font-bold tracking-tight">Новинки</h2>
          <Link
            href="/products"
            className="text-sm font-medium text-teal-700 hover:underline"
          >
            Весь каталог →
          </Link>
        </div>
        <ProductGrid products={newest.items} />
      </section>
    </div>
  );
}
