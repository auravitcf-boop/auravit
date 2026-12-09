export function ProductCardSkeleton() {
  return (
    <div className="relative flex animate-pulse flex-col overflow-hidden card-soft">
      <div className="h-[136px] w-full bg-muted sm:h-[196px]" />
      <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4">
        <div className="h-3 w-1/3 rounded-full bg-muted" />
        <div className="h-4 w-3/4 rounded-full bg-muted" />
        <div className="h-9 w-full rounded-full bg-muted" />
        <div className="h-7 w-24 rounded-full bg-muted" />
        <div className="h-11 w-full rounded-full bg-muted" />
      </div>
    </div>
  );
}
