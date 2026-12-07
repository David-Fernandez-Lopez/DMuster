"use client";

import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from "react";

type AutoTextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "rows"> & {
  /** The tallest it grows before it scrolls (default 10 lines). */
  maxRows?: number;
};

/**
 * A textarea that grows with its text up to `maxRows` (RW-13). Browsers with `field-sizing: content` do it in CSS; for the rest a
 * small effect sets the height from `scrollHeight`. Past the limit it scrolls.
 *
 * @param {AutoTextareaProps} props
 * @returns {JSX.Element}
 */
export default function AutoTextarea({ maxRows = 10, className = "", style, onInput, ...rest }: AutoTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  /** Fits the height to the content when the browser cannot do it by itself. */
  function fit() {
    const el = ref.current;
    if (!el || (typeof CSS !== "undefined" && CSS.supports("field-sizing", "content"))) {
      return;
    }
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }

  useLayoutEffect(fit);

  return (
    <textarea
      ref={ref}
      rows={2}
      {...rest}
      onInput={(event) => {
        fit();
        onInput?.(event);
      }}
      style={{ maxHeight: `calc(${maxRows} * 1.5em + 1rem)`, ...style }}
      className={`min-h-[88px] resize-none overflow-y-auto [field-sizing:content] rounded-[var(--radius-control)] border border-border bg-bg px-3 py-2 text-ink outline-none focus:border-brand ${className}`}
    />
  );
}
