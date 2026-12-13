interface ProfileCardProps {
  /** The anchor the index links to. */
  id: string;
  title: string;
  children: React.ReactNode;
}

/**
 * One of the four cards of the profile (RW-26): a heading and its body. The index's jump stops clear of the sticky
 * navigation bar and its fade through the page's `scroll-padding-top` (globals.css, RW-35).
 *
 * @param {ProfileCardProps} props
 * @returns {JSX.Element}
 */
export default function ProfileCard({ id, title, children }: ProfileCardProps) {
  return (
    <section
      id={id}
      data-fairy-perch={`profile-${id}`}
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4"
    >
      <h2 id={`${id}-title`} className="font-display text-section font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}
