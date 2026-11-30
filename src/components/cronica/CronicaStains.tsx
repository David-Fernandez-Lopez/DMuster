import { stainsFor } from "@/lib/cronica";

import styles from "./cronica.module.css";

/**
 * The damp stains of a page: 2 or 3 images whose place, size, turn and
 * opacity come from a fixed seed per screen (`stainsFor`), so a screen always
 * looks the same. Decorative: empty `alt`, hidden from assistive technology,
 * and no broken-image icon if a texture is missing (see P3).
 *
 * @param {{ card: string }} props - The screen id.
 * @returns {JSX.Element}
 */
export default function CronicaStains({ card }: { card: string }) {
  return (
    <div className={styles.stains} aria-hidden="true">
      {stainsFor(card).map((stain, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- decorative layer sized in %, height auto; next/image would need fixed dimensions
        <img
          key={i}
          src={stain.src}
          alt=""
          className={styles.stain}
          style={{
            left: `${stain.left}%`,
            top: `${stain.top}%`,
            width: `${stain.width}%`,
            transform: `rotate(${stain.rot}deg)`,
            opacity: stain.opacity,
          }}
        />
      ))}
    </div>
  );
}
