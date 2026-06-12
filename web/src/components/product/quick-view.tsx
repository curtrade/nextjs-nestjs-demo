import Image from 'next/image';
import type { ProductDetail } from '@/lib/api/types';
import { AddToCartButton } from './add-to-cart-button';
import { Price } from './price';
import { RatingStars } from './rating-stars';

export function QuickView({ product }: { product: ProductDetail }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-zinc-100">
        <Image
          src={product.imageUrl}
          alt={product.title}
          fill
          sizes="(max-width: 640px) 100vw, 320px"
          className="object-cover"
        />
      </div>

      <div>
        <h2 className="text-xl font-bold tracking-tight">{product.title}</h2>
        {product.rating.count > 0 && (
          <div className="mt-1">
            <RatingStars
              average={product.rating.average}
              count={product.rating.count}
            />
          </div>
        )}
        <Price
          kopecks={product.price}
          className="mt-3 block text-2xl font-bold"
        />
        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-zinc-600">
          {product.description}
        </p>

        <AddToCartButton productId={product.id} />

        {/* Обычный <a>, не <Link>: мы УЖЕ на URL товара (модалка его
            перехватила) — soft-навигация на тот же адрес ничего не сделает.
            Полная перезагрузка честно открывает полную страницу. */}
        <a
          href={`/products/${product.slug}`}
          className="mt-5 inline-block text-sm font-medium text-teal-700 hover:underline"
        >
          Подробнее о товаре →
        </a>
      </div>
    </div>
  );
}
