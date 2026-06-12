export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`animate-pulse rounded-2xl bg-zinc-200 ${className ?? ''}`}
    />
  );
}
