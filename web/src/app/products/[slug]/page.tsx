import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import {
  ReviewsList,
  ReviewsSkeleton,
} from '@/components/reviews/reviews-list';
import { ReviewForm } from '@/components/reviews/review-form';
import { getCurrentUser } from '@/lib/auth/session';
import { ApiError } from '@/lib/api/client';
import { getProduct, getProducts } from '@/lib/api/products';
import type { ProductDetail } from '@/lib/api/types';
import { AddToCartButton } from '@/components/product/add-to-cart-button';
import { Price } from '@/components/product/price';
import { RatingStars } from '@/components/product/rating-stars';

// Сегменты, не попавшие в generateStaticParams,
// рендерятся по требованию (и кэшируются), а не дают 404.
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    // Тот же запрос, что и в компоненте страницы: request memoization
    // склеит их в один реальный вызов API (глава 05).
    const product = await getProduct(slug);
    return {
      title: product.title,
      description: product.description,
      openGraph: {
        title: product.title,
        description: product.description,
      },
    };
  } catch (e) {
    // Метаданные не должны ронять страницу: 404 обработает сам page.
    if (e instanceof ApiError && e.status === 404) {
      return { title: 'Товар не найден' };
    }
    throw e;
  }
}

async function loadStaticParams() {
  // На сборке узнаём у API список товаров и пререндерим их страницы.
  const { items } = await getProducts({ limit: 48 });
  return items.map((product) => ({ slug: product.slug }));
}

// В Docker-сборке API недоступен (образ строится до запуска сервисов),
// поэтому экспорт generateStaticParams убирается целиком — маршрут
// рендерится по требованию (ƒ). Вернуть [] нельзя: Next пометил бы
// маршрут как SSG без путей и в рантайме упал бы на cookies()
// с ошибкой «static to dynamic at runtime» (глава 17).
export const generateStaticParams = process.env.NEXT_BUILD_SKIP_SSG
  ? undefined
  : loadStaticParams;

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

  // Нужен только для выбора «форма отзыва или ссылка на вход».
  const user = await getCurrentUser();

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
          <AddToCartButton productId={product.id} />
        </div>
      </div>

      <section className="mt-14">
        <h2 className="mb-6 text-2xl font-bold tracking-tight">Отзывы</h2>

        <div className="mb-8">
          {user ? (
            <ReviewForm slug={slug} />
          ) : (
            <p className="rounded-2xl border border-dashed border-zinc-300 p-5 text-sm text-zinc-500">
              <Link
                href={`/login?from=/products/${slug}`}
                className="font-medium text-teal-700 hover:underline"
              >
                Войдите
              </Link>
              , чтобы оставить отзыв.
            </p>
          )}
        </div>

        {/* API отдаёт отзывы с задержкой ~800 мс. Suspense позволяет
            отправить страницу сразу, а отзывы достримить позже. */}
        <Suspense fallback={<ReviewsSkeleton />}>
          <ReviewsList slug={slug} />
        </Suspense>
      </section>
    </article>
  );
}
