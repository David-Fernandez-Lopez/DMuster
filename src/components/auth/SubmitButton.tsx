"use client";

import Button from "@/components/ui/Button";

/**
 * Primary submit button for the auth forms. Vellum ("vitela clara") surface with
 * the brand-colored double fillet; disabled while the action is pending.
 *
 * @param {{ label: string; pendingLabel: string; isPending: boolean }} props
 * @returns {JSX.Element} The submit button.
 */
export default function SubmitButton({
  label,
  pendingLabel,
  isPending,
}: {
  label: string;
  pendingLabel: string;
  isPending: boolean;
}) {
  return (
    <Button
      variant="primary"
      type="submit"
      disabled={isPending}
      className="w-full"
    >
      {isPending ? pendingLabel : label}
    </Button>
  );
}
