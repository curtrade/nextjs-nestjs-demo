import Image from 'next/image';
import Link from 'next/link';

export default function HomePage() {
  return (
    <section className="grid items-center gap-10 py-10 md:grid-cols-2">
      <div>
        <p className="mb-3 text-sm font-semibold tracking-widest text-teal-600 uppercase">
          Учебный магазин
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-balance">
          Электроника, на которой мы учим Next.js
        </h1>
        <p className="mt-4 text-lg text-zinc-600">
          Каталог, корзина и заказы появятся в следующих главах. Пока здесь
          проверяем layout, шрифты и оптимизацию изображений.
        </p>
        <Link
          href="/products"
          className="mt-8 inline-block rounded-full bg-teal-600 px-6 py-3 font-medium text-white transition-colors hover:bg-teal-700"
        >
          В каталог
        </Link>
      </div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
        <Image
          src="https://picsum.photos/seed/techshop-hero/1200/900"
          alt="Витрина TechShop"
          fill
          priority
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover"
        />
      </div>
    </section>
  );
}
