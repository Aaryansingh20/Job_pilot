import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 py-6">
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="grid gap-5 md:grid-cols-12">
        <div className="flex flex-col gap-3 md:col-span-5">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-[420px] w-full rounded-2xl md:col-span-7" />
      </div>
    </div>
  );
}
