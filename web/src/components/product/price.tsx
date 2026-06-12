import { formatPrice } from '@/lib/format';

export function Price({
  kopecks,
  className,
}: {
  kopecks: number;
  className?: string;
}) {
  return <span className={className}>{formatPrice(kopecks)}</span>;
}
