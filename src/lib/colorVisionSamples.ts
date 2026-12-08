import type { ColorVision } from "@/lib/colorVision";

/**
 * The S / O / T / N / B colours of each palette, for the swatches of the colour-blind picker (RW-26), which must show a
 * palette that is not the one applied. A copy of `globals.css`; `colorVisionSamples.test.ts` keeps them equal.
 */
export const COLOR_VISION_SAMPLES: Record<ColorVision | "off", readonly string[]> = {
  off: ["light-dark(#3e9a63, #5fbe85)", "light-dark(#3f7cb8, #6ea6dc)", "light-dark(#c79a3e, #dcb85a)", "light-dark(#b8402f, #e0745e)", "light-dark(#6a5d96, #a497d6)"],
  protan: ["light-dark(#005b6b, #59ffc2)", "light-dark(#1560cc, #87c2fd)", "light-dark(#6d6e00, #debb13)", "light-dark(#890304, #eb693c)", "light-dark(#71006a, #c46aeb)"],
  deutan: ["light-dark(#1b747c, #50ffd2)", "light-dark(#435ddf, #468fff)", "light-dark(#504104, #f7c504)", "light-dark(#cb2a0d, #fe5b57)", "light-dark(#572081, #c1aaff)"],
  tritan: ["light-dark(#054f33, #14b139)", "light-dark(#006eb3, #94dcff)", "light-dark(#846502, #f6ca76)", "light-dark(#cb271e, #fb584c)", "light-dark(#6f006d, #bb6fee)"],
  all: ["light-dark(#0c776e, #14bdac)", "light-dark(#1d486d, #b1e7ff)", "light-dark(#666601, #ffcf1b)", "light-dark(#702803, #ef7c03)", "light-dark(#a13cb8, #ad72fd)"],
};
