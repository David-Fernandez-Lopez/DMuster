"use client";

import { useTranslation } from "react-i18next";

interface AuthFieldProps {
  id: string;
  name: string;
  type: "text" | "email" | "password";
  label: string;
  autoComplete?: string;
  required?: boolean;
  /** Pre-filled value for edit forms (uncontrolled input). */
  defaultValue?: string;
  /** Maximum number of characters the input accepts. */
  maxLength?: number;
  /** Extra classes appended to the input (e.g. `uppercase`). */
  inputClassName?: string;
  /** i18n key of the field-level error, if any. */
  errorKey?: string;
  /** Renders the input non-editable (e.g. the fixed email on the invite accept form). */
  readOnly?: boolean;
  /** A line of help under the control. */
  hint?: string;
  /** Marks the field as wrong when the error is told elsewhere (a form-wide banner). */
  invalid?: boolean;
  /** The id of that banner. */
  errorId?: string;
  /** Controlled value, for what must survive a failed submit. */
  value?: string;
  onChange?: (value: string) => void;
}

/**
 * Labelled input used by the auth forms, rendering a translated field error and
 * a help line beneath the control when present. Hit target ≥44px (design handoff).
 *
 * @param {AuthFieldProps} props - Field configuration.
 * @returns {JSX.Element} The labelled input.
 */
export default function AuthField({
  id,
  name,
  type,
  label,
  autoComplete,
  required,
  defaultValue,
  maxLength,
  inputClassName,
  errorKey,
  readOnly,
  hint,
  invalid,
  errorId,
  value,
  onChange,
}: AuthFieldProps) {
  const { t } = useTranslation();
  const wrong = Boolean(errorKey) || Boolean(invalid);
  const describedBy = [errorKey ? `${id}-error` : errorId, hint ? `${id}-hint` : undefined].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-ui font-semibold text-ink">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required={required}
        defaultValue={defaultValue}
        value={value}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        maxLength={maxLength}
        readOnly={readOnly}
        aria-invalid={wrong ? true : undefined}
        aria-describedby={describedBy || undefined}
        aria-readonly={readOnly ? true : undefined}
        className={`min-h-[44px] rounded-[var(--radius-control)] border px-3 text-ink outline-none focus:border-brand ${wrong ? "border-[color:var(--color-n)]" : "border-border"}${
          readOnly ? " bg-bg-elevated text-ink-muted" : " bg-bg"
        }${inputClassName ? ` ${inputClassName}` : ""}`}
      />
      {errorKey ? (
        <p id={`${id}-error`} className="text-help font-semibold text-n" role="alert">
          {t(errorKey)}
        </p>
      ) : null}
      {hint ? (
        <p id={`${id}-hint`} className="text-help text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
