export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col">
      <div className="skeleton-shimmer aspect-[4/5] w-full ring-1 ring-border/40" />
      <div className="flex flex-1 flex-col gap-2.5 pt-4">
        <div className="skeleton-shimmer h-3 w-1/3 rounded-none" />
        <div className="skeleton-shimmer h-5 w-4/5 rounded-none" />
        <div className="skeleton-shimmer mt-1 h-4 w-24 rounded-none" />
      </div>
    </div>
  );
}
