import Link from 'next/link';

export function Pagination({
  page,
  pages,
  searchParams,
}: {
  page: number;
  pages: number;
  searchParams: Record<string, string | undefined>;
}) {
  if (pages <= 1) return null;

  function hrefFor(target: number): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (value) params.set(key, value);
    }
    params.set('page', String(target));
    return `/products?${params.toString()}`;
  }

  return (
    <nav
      aria-label="Страницы каталога"
      className="mt-10 flex justify-center gap-2"
    >
      {Array.from({ length: pages }, (_, i) => i + 1).map((target) =>
        target === page ? (
          <span
            key={target}
            aria-current="page"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-600 text-sm font-medium text-white"
          >
            {target}
          </span>
        ) : (
          <Link
            key={target}
            href={hrefFor(target)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-300 bg-white text-sm font-medium transition-colors hover:border-teal-600 hover:text-teal-700"
          >
            {target}
          </Link>
        ),
      )}
    </nav>
  );
}
