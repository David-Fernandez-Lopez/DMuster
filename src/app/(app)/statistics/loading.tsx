import Skeleton, { SkeletonGroup } from "@/components/ui/Skeleton";

/**
 * Placeholder shown while a statistics tab loads: the same card grid as the tabs themselves, with the shape of the cards.
 *
 * @returns {JSX.Element}
 */
export default function StatisticsLoading() {
  return (
    <SkeletonGroup className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-[10px]">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} shape="block" />
      ))}
    </SkeletonGroup>
  );
}
