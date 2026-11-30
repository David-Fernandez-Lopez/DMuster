import styles from "./cronica.module.css";

// The chronicle's text styles (handoff README, «Textos»), as small components so
// screens never repeat class names. All of them accept extra classes for the
// entrance steps (`in`, `in2`, `in3`) that CR-07 animates.

type TextProps = { children: React.ReactNode; className?: string; style?: React.CSSProperties };

/** Cinzel Decorative 30 px word under the figure ("veces"). */
export function Word({ children, className = "", style }: TextProps) {
  return (
    <p className={`${styles.word} ${className}`} style={style}>
      {children}
    </p>
  );
}

/**
 * The screen's sentence, with its bold middle: `[before, bold, after]`.
 *
 * @param {{ parts: [string, string, string]; className?: string; style?: React.CSSProperties }} props
 * @returns {JSX.Element}
 */
export function Phrase({ parts, className = "", style }: { parts: [string, string, string]; className?: string; style?: React.CSSProperties }) {
  const [before, bold, after] = parts;
  return (
    <p className={`${styles.phrase} ${className}`} style={style}>
      {before}
      {bold ? <b>{bold}</b> : null}
      {after}
    </p>
  );
}

/** Small note under the phrase. */
export function Foot({ children, className = "" }: TextProps) {
  return <p className={`${styles.foot} ${className}`}>{children}</p>;
}

/** Pill above the figure ("Desde que llegaste en junio"). */
export function Kick({ children, className = "" }: TextProps) {
  return <span className={`${styles.kick} ${className}`}>{children}</span>;
}

/** Small upper-case label. */
export function Lab({ children, className = "", style }: TextProps) {
  return (
    <span className={`${styles.lab} ${className}`} style={style}>
      {children}
    </span>
  );
}

/** "DMuster" always set as its wordmark: never split, never upper-cased. */
export function DmMark({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <span className={`${styles.dm} ${className}`} style={style}>
      DMuster
    </span>
  );
}

/** The entrance-step classes, for screens that place their own elements. */
export const enter = { in: styles.in, in2: styles.in2, in3: styles.in3, ink: styles.ink };
