import type { ReactNode } from "react";

import Illustration, { type IllustrationName } from "./illustrations";
import ButtonLink from "./ButtonLink";

interface EmptyStateProps {
  illustration: IllustrationName;
  /** A chronicler's phrase: what is not here yet, said with some character. */
  title: string;
  /** One line that says what to do. */
  text?: string;
  /** The one action, as a link. */
  action?: { label: string; href: string };
  /** Own controls instead of (or beside) the link action: a button that opens a panel, a «clear filters» link. */
  children?: ReactNode;
}

/**
 * An empty list or log (RW-13): a dashed card with one of our own illustrations (rune stone, dice, map, parchment), a chronicler's
 * phrase, a line of help and, if there is something to do, the one action. Every list has one instead of a bare sentence.
 *
 * @param {EmptyStateProps} props
 * @returns {JSX.Element}
 */
export default function EmptyState({ illustration, title, text, action, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-[var(--radius-card)] border border-dashed border-border bg-bg-elevated px-5 py-9 text-center">
      <Illustration name={illustration} className="h-16 w-16 text-ink-muted" />
      <p className="font-display text-card font-semibold text-ink">{title}</p>
      {text ? <p className="max-w-[26ch] text-help text-ink-muted sm:max-w-sm">{text}</p> : null}
      {action ? (
        <ButtonLink variant="secondary" href={action.href} className="mt-1">
          {action.label}
        </ButtonLink>
      ) : null}
      {children ? <div className="mt-1 flex justify-center">{children}</div> : null}
    </div>
  );
}
