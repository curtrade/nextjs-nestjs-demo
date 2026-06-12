import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import {
  ReviewsList,
  ReviewsSkeleton,
} from '@/components/reviews/reviews-list';
import { ApiError } from '@/lib/api/client';
import { getProduct, getProducts } from '@/lib/api/products';
import type { ProductDetail } from '@/lib/api/types';
import { Price } from '@/components/product/price';
import { RatingStars } from '@/components/product/rating-stars';

// Сегменты, не попавшие в generateStaticParams,
// рендерятся по требованию (и кэшируются), а не дают 404.
export const dynamicParams = true;

export async function generateStaticParams() {
  // На сборке узнаём у API список товаров и пререндерим их страницы.
  const { items } = await getProducts({ limit: 48 });
  return items.map((product) => ({ slug: product.slug }));
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let product: ProductDetail;
  try {
    product = await getProduct(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }

  return (
    <article className="py-4">
      <nav className="mb-6 text-sm text-zinc-500">
        <Link href="/products" className="hover:text-zinc-900">
          Каталог
        </Link>
        {product.category && (
          <>
            {' / '}
            <Link
              href={`/products?category=${product.category.slug}`}
              className="hover:text-zinc-900"
            >
              {product.category.name}
            </Link>
          </>
        )}
        {' / '}
        <span className="text-zinc-900">{product.title}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-zinc-100">
          <Image
            src={product.imageUrl}
            alt={product.title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
        </div>

        <div>
          <h1 className="text-3xl font-bold tracking-tight">{product.title}</h1>
          {product.rating.count > 0 && (
            <div className="mt-2">
              <RatingStars
                average={product.rating.average}
                count={product.rating.count}
              />
            </div>
          )}
          <Price
            kopecks={product.price}
            className="mt-4 block text-3xl font-bold"
          />
          <p className="mt-2 text-sm text-zinc-500">
            {product.stock > 0
              ? `В наличии: ${product.stock} шт.`
              : 'Нет в наличии'}
          </p>
          <p className="mt-6 max-w-prose leading-relaxed text-zinc-700">
            {product.description}
          </p>
          {/* Заглушка: настоящая кнопка с server action появится в главе 08 */}
          <button
            type="button"
            disabled
            className="mt-8 cursor-not-allowed rounded-full bg-zinc-300 px-8 py-3 font-medium text-white"
            title="Корзина появится в главе 08"
          >
            В корзину
          </button>
        </div>
      </div>

      <section className="mt-14">
        <h2 className="mb-6 text-2xl font-bold tracking-tight">Отзывы</h2>
        {/* API отдаёт отзывы с задержкой ~800 мс. Suspense позволяет
            отправить страницу сразу, а отзывы достримить позже. */}
        <Suspense fallback={<ReviewsSkeleton />}>
          <ReviewsList slug={slug} />
        </Suspense>
      </section>
    </article>
  );
}
