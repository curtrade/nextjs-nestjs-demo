import Link from 'next/link';

// Рендерится на notFound() из любого маршрута и на неизвестных URL.
export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-sm font-semibold tracking-widest text-teal-600 uppercase">
        Ошибка 404
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">
        Такой страницы нет
      </h1>
      <p className="mt-3 text-zinc-600">
        Возможно, товар сняли с продажи или в адресе опечатка.
      </p>
      <Link
        href="/products"
        className="mt-8 inline-block rounded-full bg-teal-600 px-8 py-3 font-medium text-white transition-colors hover:bg-teal-700"
      >
        В каталог
      </Link>
    </div>
  );
}
