export function ProductCardSkeleton() {
  return (
    <div className="relative flex animate-pulse flex-col rounded-2xl border border-border bg-card p-2.5">
      <div className="h-[136px] w-full rounded-[18px] bg-muted sm:h-[204px] sm:rounded-[22px]" />
      <div className="flex flex-1 flex-col gap-3 px-1 pt-3.5">
        <div className="h-3 w-1/3 rounded-full bg-muted" />
        <div className="h-4 w-3/4 rounded-full bg-muted" />
        <div className="flex items-end justify-between">
          <div className="h-7 w-24 rounded-full bg-muted" />
          <div className="h-11 w-11 rounded-full bg-muted" />
        </div>
      </div>
    </div>
  );
}
