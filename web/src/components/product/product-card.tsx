import Image from 'next/image';
import Link from 'next/link';
import type { Product } from '@/lib/api/types';
import { Price } from './price';

export function ProductCard({ product }: { product: Product }) {
  return (
    <Link
      href={`/products/${product.slug}`}
      className="group overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-shadow hover:shadow-lg"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-zinc-100">
        <Image
          src={product.imageUrl}
          alt={product.title}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
      <div className="p-4">
        <h3 className="font-medium text-zinc-900">{product.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-zinc-500">
          {product.description}
        </p>
        <Price kopecks={product.price} className="mt-3 block font-semibold" />
      </div>
    </Link>
  );
}
