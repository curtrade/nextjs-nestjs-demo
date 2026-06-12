import { Skeleton } from '@/components/ui/skeleton';

// Suspense-fallback всего маршрута /products: показывается мгновенно,
// пока серверный компонент ждёт данные.
export default function ProductsLoading() {
  return (
    <div className="py-4">
      <Skeleton className="mb-6 h-9 w-44" />
      <div className="mb-8 flex flex-col gap-3 md:flex-row">
        <Skeleton className="h-10 md:max-w-sm md:flex-1" />
        <Skeleton className="h-10 w-64" />
      </div>
      <Skeleton className="mb-4 h-5 w-28" />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-80" />
        ))}
      </div>
    </div>
  );
}
