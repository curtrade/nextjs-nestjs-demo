export function RatingStars({
  average,
  count,
}: {
  average: number;
  count?: number;
}) {
  const rounded = Math.round(average);
  return (
    <span
      className="inline-flex items-center gap-1 text-sm"
      aria-label={`Рейтинг ${average.toFixed(1)} из 5`}
    >
      <span aria-hidden className="tracking-tight text-amber-500">
        {'★'.repeat(rounded)}
        {'☆'.repeat(5 - rounded)}
      </span>
      {count !== undefined && (
        <span className="text-zinc-500">
          {average.toFixed(1)} · {count}
        </span>
      )}
    </span>
  );
}
