import Icon from "@/components/ui/Icon";

interface AuthAlertProps {
  /** `error` is announced at once; `success` politely. */
  tone?: "error" | "success";
  /** An id so the field at fault can point at it. */
  id?: string;
  children: React.ReactNode;
}

/**
 * The banner of an access screen: an icon, a colour and the words in ink, so it never rests on colour alone.
 *
 * @param {AuthAlertProps} props
 * @returns {JSX.Element}
 */
export default function AuthAlert({ tone = "error", id, children }: AuthAlertProps) {
  const error = tone === "error";
  return (
    <p
      id={id}
      role={error ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-[var(--radius-control)] border p-3 text-ui text-ink ${
        error ? "border-[color:var(--color-n)] bg-n-soft" : "border-[color:var(--color-s)] bg-s-soft"
      }`}
    >
      <Icon name={error ? "x" : "check"} className={`mt-0.5 h-4 w-4 shrink-0 ${error ? "text-n" : "text-s"}`} />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
