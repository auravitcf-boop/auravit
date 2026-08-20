export function ProductCardSkeleton() {
  return (
    <div className="relative flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-sm animate-pulse">
      <div className="aspect-[4/3] w-full bg-muted" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="h-4 w-3/4 rounded-md bg-muted" />
        <div className="h-3 w-full rounded-md bg-muted" />
        <div className="h-3 w-5/6 rounded-md bg-muted" />
        <div className="mt-4 flex items-end justify-between">
          <div className="h-5 w-20 rounded-md bg-muted" />
          <div className="h-9 w-20 rounded-md bg-muted" />
        </div>
      </div>
    </div>
  );
}
