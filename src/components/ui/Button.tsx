import type { ButtonHTMLAttributes, Ref } from "react";

import Icon, { type IconName } from "./Icon";
import { buttonClass, type ButtonVariant } from "./buttonClass";

type CommonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "aria-label"> & {
  /** Layout utilities only (`flex-1`, `w-full`, `shrink-0`, `self-start`…): the look comes from the variant. */
  className?: string;
  /** A ref to the underlying `<button>` (React 19 passes it as a prop). */
  ref?: Ref<HTMLButtonElement>;
};

type TextButtonProps = CommonProps & {
  variant?: Exclude<ButtonVariant, "icon">;
};

type IconButtonProps = CommonProps & {
  variant: "icon";
  /** The icon to show. */
  icon: IconName;
  /** The accessible name: an icon-only button has no text, so this is required. */
  label: string;
};

/**
 * The app's button (RW-10): `primary` (the one main action of a screen, brand fill), `secondary`
 * (the vitela default), `danger` (red text and ring for destructive actions) and `dangerSolid` (its
 * confirmation); `icon` is a square icon-only button whose `label` is required by the type. Always at
 * least 44 px high, and a `<button type="button">` unless told otherwise.
 *
 * @param {TextButtonProps | IconButtonProps} props
 * @returns {JSX.Element}
 */
export default function Button(props: TextButtonProps | IconButtonProps) {
  if (props.variant === "icon") {
    const { variant, icon, label, className, children, type = "button", ...rest } = props;
    return (
      <button type={type} aria-label={label} className={buttonClass(variant, className)} {...rest}>
        <Icon name={icon} className="h-5 w-5" />
        {children}
      </button>
    );
  }
  const { variant = "secondary", className, children, type = "button", ...rest } = props;
  return (
    <button type={type} className={buttonClass(variant, className)} {...rest}>
      {children}
    </button>
  );
}
