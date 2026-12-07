import Skeleton, { SkeletonGroup } from "@/components/ui/Skeleton";

/**
 * Placeholder while the campaigns list loads: a few cards, with the shape of the real ones.
 *
 * @returns {JSX.Element}
 */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-list flex-1 px-6 py-8">
      <SkeletonGroup className="flex flex-col gap-3">
        <Skeleton className="h-9 w-1/2" />
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} shape="block" />
        ))}
      </SkeletonGroup>
    </main>
  );
}
