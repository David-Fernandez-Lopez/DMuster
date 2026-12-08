import FoldedSection from "@/components/ui/FoldedSection";

interface CampaignSectionProps {
  /** Section heading, already translated by the server component. */
  title: string;
  /** Number of campaigns in the group, shown next to the title. */
  count: number;
  /** The archived group: starts folded and can be folded again. */
  foldable?: boolean;
  /** The campaign cards, as `<li>`s. */
  children: React.ReactNode;
}

/**
 * One group of «Mis campañas» (RW-24): a heading with its count over a grid of cards, one to three columns. The archived
 * group is a `FoldedSection`.
 *
 * @param {CampaignSectionProps} props
 * @returns {JSX.Element}
 */
export default function CampaignSection({ title, count, foldable = false, children }: CampaignSectionProps) {
  const grid = <ul className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{children}</ul>;

  if (foldable) {
    return (
      <FoldedSection title={title} count={count}>
        {grid}
      </FoldedSection>
    );
  }

  return (
    <section>
      <h2 className="flex min-h-[44px] items-center gap-2 font-display text-section font-semibold text-ground-ink">
        {title} <span className="text-ui font-semibold">{count}</span>
      </h2>
      {grid}
    </section>
  );
}
