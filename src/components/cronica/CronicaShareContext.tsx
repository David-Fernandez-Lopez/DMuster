"use client";

import { createContext, useContext } from "react";

/** What the viewer offers the epilogue's buttons (rendered on the server). */
export type CronicaShareApi = {
  /** "Compartir mi crónica": the summary image, or the epilogue's without a summary. */
  shareMine: () => void;
  /** An image is being prepared. */
  busy: boolean;
  /** The player has a summary image (games > 0). */
  hasSummary: boolean;
  /** Opens the summary dialog; the opener gets the focus back. */
  openSummary: (opener: HTMLElement) => void;
};

export const CronicaShareContext = createContext<CronicaShareApi | null>(null);

/**
 * The viewer's sharing API, for components inside a page.
 *
 * @returns {CronicaShareApi | null} The API, or null outside the viewer.
 */
export function useCronicaShare(): CronicaShareApi | null {
  return useContext(CronicaShareContext);
}
