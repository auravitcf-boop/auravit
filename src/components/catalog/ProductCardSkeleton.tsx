export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col">
      <div className="skeleton-shimmer aspect-[3/4] w-full" />
      <div className="flex flex-1 flex-col gap-3 pt-5">
        <div className="skeleton-shimmer h-2.5 w-16" />
        <div className="skeleton-shimmer h-4 w-3/4" />
        <div className="skeleton-shimmer h-6 w-32" />
        <div className="skeleton-shimmer h-7 w-28" />
        <div className="skeleton-shimmer mt-1 h-11 w-full" />
      </div>
    </div>
  );
}
