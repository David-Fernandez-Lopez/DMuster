import Link from "next/link";
import type { ComponentProps } from "react";

import Icon, { type IconName } from "./Icon";
import { buttonClass, type ButtonVariant } from "./buttonClass";

type LinkProps = Omit<ComponentProps<typeof Link>, "className" | "aria-label">;

type TextLinkProps = LinkProps & {
  variant?: Exclude<ButtonVariant, "icon">;
  /** Layout utilities only. */
  className?: string;
};

type IconLinkProps = LinkProps & {
  variant: "icon";
  icon: IconName;
  /** The accessible name: an icon-only link has no text, so this is required. */
  label: string;
  className?: string;
};

/**
 * A link that looks like a `Button` (for navigation: back to a list, next page, open the chronicle). Same
 * variants and size; it stays a real link, so it is a destination, not an action. The `icon` variant is a
 * square icon-only link whose `label` is required by the type.
 *
 * @param {TextLinkProps | IconLinkProps} props
 * @returns {JSX.Element}
 */
export default function ButtonLink(props: TextLinkProps | IconLinkProps) {
  if (props.variant === "icon") {
    const { variant, icon, label, className, children, ...rest } = props;
    return (
      <Link aria-label={label} className={buttonClass(variant, className)} {...rest}>
        <Icon name={icon} className="h-5 w-5" />
        {children}
      </Link>
    );
  }
  const { variant = "secondary", className, ...rest } = props;
  return <Link className={buttonClass(variant, className)} {...rest} />;
}
