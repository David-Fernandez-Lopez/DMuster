import { illumSize, textureFor } from "@/lib/cronica";

import styles from "./cronica.module.css";

interface IlluminatedNumberProps {
  /** The figure (or, on the cover, the initial). */
  value: number | string;
  /** Screen id: with `playerId`, seeds the texture's turn. */
  card: string;
  /** The player's id, so the viewer and the exported image match. */
  playerId: string;
  /** Busy screen (bars, rows, or kicker and note): 120 px instead of 164. */
  small?: boolean;
  /** `cover`: 132 × 132 initial in Almendra Display; `dice`: 124 × 124 figure. */
  variant?: "figure" | "cover" | "dice";
  /** Accessible reading of the figure with its word ("41 veces"). */
  ariaLabel?: string;
}

/**
 * The illuminated capital holding a screen's single figure: a brown box with a
 * double rule, the dust-and-crack texture turned by `textureFor` (only the
 * texture turns, through `--rot`/`--flip` on `::before`; the figure stays
 * upright) and four light filigrees. Sized by `illumSize`.
 *
 * @param {IlluminatedNumberProps} props
 * @returns {JSX.Element}
 */
export default function IlluminatedNumber({
  value,
  card,
  playerId,
  small = false,
  variant = "figure",
  ariaLabel,
}: IlluminatedNumberProps) {
  const texture = textureFor(card, playerId);
  const turn = { "--rot": `${texture.rot}deg`, "--flip": texture.flip } as React.CSSProperties;
  let size: React.CSSProperties;
  if (variant === "cover") {
    size = { width: 132, height: 132, fontSize: 92, paddingTop: 8 };
  } else if (variant === "dice") {
    size = { width: 124, height: 124, fontSize: 64 };
  } else {
    const m = illumSize(value, small);
    size = { height: m.height, minWidth: m.minWidth, padding: `0 ${m.paddingX}px`, fontSize: m.fontSize };
  }

  return (
    <div
      className={`${styles.illum} ${variant === "cover" ? styles.cap : ""} ${styles.ink}`}
      style={{ ...turn, ...size }}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      data-texture-rot={texture.rot}
    >
      {value}
    </div>
  );
}
