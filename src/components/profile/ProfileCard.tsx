interface ProfileCardProps {
  /** The anchor the index links to. */
  id: string;
  title: string;
  children: React.ReactNode;
}

/**
 * One of the four cards of the profile (RW-26): a heading and its body. `scroll-mt` keeps the heading clear of the sticky
 * navigation bar when the index jumps to it.
 *
 * @param {ProfileCardProps} props
 * @returns {JSX.Element}
 */
export default function ProfileCard({ id, title, children }: ProfileCardProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-24 flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4"
    >
      <h2 id={`${id}-title`} className="font-display text-section font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}
