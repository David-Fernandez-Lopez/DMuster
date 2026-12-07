import Skeleton, { SkeletonGroup } from "@/components/ui/Skeleton";

/**
 * Placeholder while the campaigns list loads: a few cards, with the shape and width of the real ones. It lives in the
 * `(list)` group so it only covers `/campaigns`, not a campaign's own pages.
 *
 * @returns {JSX.Element}
 */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-wide flex-1 px-6 py-8">
      <SkeletonGroup className="flex flex-col gap-3">
        <Skeleton className="h-9 w-1/2" />
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} shape="block" />
        ))}
      </SkeletonGroup>
    </main>
  );
}
