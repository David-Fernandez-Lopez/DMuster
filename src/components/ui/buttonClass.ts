/** The variants of a button (RW-10). `icon` is the square, icon-only one and needs a label. */
export type ButtonVariant = "primary" | "secondary" | "danger" | "dangerSolid" | "icon";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "dm-btn-primary",
  secondary: "dm-btn-secondary",
  danger: "dm-btn-danger",
  dangerSolid: "dm-btn-danger-solid",
  icon: "dm-btn-secondary dm-btn-icon",
};

/**
 * The class string of a button: the shared `dm-btn` recipe plus its variant, and any layout
 * utilities of the caller (`flex-1`, `w-full`, `shrink-0`…). Use `Button` or `ButtonLink` instead
 * unless the element cannot be one of them.
 *
 * @param {ButtonVariant} variant - Which button.
 * @param {string} [extra] - Layout utilities to add.
 * @returns {string} The class string.
 */
export function buttonClass(variant: ButtonVariant, extra = ""): string {
  return `dm-btn ${VARIANT_CLASS[variant]} ${extra}`.trim();
}
