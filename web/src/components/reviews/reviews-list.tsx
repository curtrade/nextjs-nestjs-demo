import { getReviews } from '@/lib/api/reviews';
import { RatingStars } from '@/components/product/rating-stars';
import { Skeleton } from '@/components/ui/skeleton';

export async function ReviewsList({ slug }: { slug: string }) {
  const reviews = await getReviews(slug);

  if (reviews.length === 0) {
    return <p className="text-zinc-500">Отзывов пока нет.</p>;
  }

  return (
    <ul className="space-y-4">
      {reviews.map((review) => (
        <li
          key={review.id}
          className="rounded-2xl border border-zinc-200 bg-white p-5"
        >
          <div className="flex items-center justify-between gap-4">
            <span className="font-medium">{review.user.name}</span>
            <time dateTime={review.createdAt} className="text-sm text-zinc-500">
              {new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long' }).format(
                new Date(review.createdAt),
              )}
            </time>
          </div>
          <div className="mt-1">
            <RatingStars average={review.rating} />
          </div>
          <p className="mt-3 leading-relaxed text-zinc-700">{review.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function ReviewsSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
    </div>
  );
}
