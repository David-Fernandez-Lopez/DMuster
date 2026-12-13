import { type CSSProperties, useId } from "react";

import { FLAP_POSES, REST_POSE, SPRITE_GRID, spriteFrames } from "@/lib/fairy/sprite";

/** The rectangles of each pose, built once: the art never changes at run time. */
const FRAMES = spriteFrames();

/**
 * The fairy herself (FA-01): the pixel art of `src/lib/fairy/sprite.ts` drawn crisp, over a soft halo (the one thing that is
 * not pixel art). The four frames of the flap are stacked and shown one at a time by CSS (`.dm-fairy-frame`, see
 * globals.css); `data-rest` marks the pose shown still. Given a `pose`, only that one is drawn, still (the development
 * page shows them side by side). Purely decorative: `aria-hidden`, no text.
 *
 * @param {{ className?: string; pose?: "up" | "level" | "down" }} props
 * @returns {JSX.Element}
 */
export default function FairySprite({ className = "", pose }: { className?: string; pose?: "up" | "level" | "down" }) {
  const haloId = `fairy-halo-${useId().replace(/:/g, "")}`;

  return (
    <svg
      viewBox={`0 0 ${SPRITE_GRID} ${SPRITE_GRID}`}
      className={`dm-fairy-flip ${className}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={haloId}>
          <stop offset="0%" className="dm-fairy-halo-stop" stopOpacity="0.9" />
          <stop offset="45%" className="dm-fairy-halo-stop" stopOpacity="0.35" />
          <stop offset="100%" className="dm-fairy-halo-stop" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="dm-fairy-halo" cx="8" cy="8" r="9" fill={`url(#${haloId})`} shapeRendering="auto" />
      {/* FA-02: a pixel «!» beside her head (not over it: on the logo that would be off the screen), shown only while she
          has news (`[data-news]`, globals.css). */}
      <g className="dm-fairy-alert">
        <rect x="16" y="0" width="4" height="5" className="dm-fairy-px-line" />
        <rect x="16" y="4" width="4" height="3" className="dm-fairy-px-line" />
        <rect x="17" y="1" width="2" height="3" className="dm-fairy-px-rim" />
        <rect x="17" y="5" width="2" height="1" className="dm-fairy-px-rim" />
      </g>
      {pose ? (
        <g>{pixels(pose)}</g>
      ) : (
        FLAP_POSES.map((framePose, index) => (
          <g
            key={index}
            className="dm-fairy-frame"
            data-rest={index === FLAP_POSES.indexOf(REST_POSE) ? "" : undefined}
            style={{ "--frame": index } as CSSProperties}
          >
            {pixels(framePose)}
          </g>
        ))
      )}
    </svg>
  );
}

/**
 * The rectangles of one pose.
 *
 * @param {"up" | "level" | "down"} pose
 * @returns {JSX.Element[]}
 */
function pixels(pose: "up" | "level" | "down") {
  return FRAMES[pose].map((run) => (
    <rect key={`${run.x}-${run.y}`} x={run.x} y={run.y} width={run.width} height={1} className={`dm-fairy-px-${run.kind}`} />
  ));
}
