/**
 * The card of an access screen (RW-27), with its heading if it has one.
 *
 * @param {{ title?: string; children: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export default function AuthCard({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
      {title ? <h2 className="text-card font-bold text-ink">{title}</h2> : null}
      {children}
    </div>
  );
}
