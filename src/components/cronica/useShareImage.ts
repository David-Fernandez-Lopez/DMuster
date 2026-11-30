"use client";

import { useCallback, useRef, useState } from "react";

/** A screen to export: its 1-based position in the viewer, or the summary. */
export type ShareTarget = number | "resumen";

/**
 * URL of a screen's image (`GET /api/cronica/2026/imagen`).
 *
 * @param {ShareTarget} target - The screen.
 * @param {string | null} demo - Sample variant (development only).
 * @returns {string} The URL.
 */
export function imageUrl(target: ShareTarget, demo: string | null): string {
  const query = new URLSearchParams({ p: String(target), ...(demo ? { demo } : {}) });
  return `/api/cronica/2026/imagen?${query}`;
}

/**
 * Saves a file through a temporary download link.
 *
 * @param {File} file - The image.
 */
function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Sharing a screen as an image (CR-08). Fetches the PNG (kept in memory per
 * screen), then hands it to the Web Share API as a file; where files cannot
 * be shared, it is downloaded instead. Cancelling the share sheet is not an
 * error. If the browser refuses because the tap is too old by the time the
 * image arrives (Safari), it is downloaded too. A failure is reported, never
 * silent.
 *
 * @param {{ demo: string | null; title: string }} options - Sample variant and the share's title.
 * @returns {{ share: (t: ShareTarget) => Promise<void>; prefetch: (t: ShareTarget) => void; busy: ShareTarget | null; failed: boolean }}
 */
export function useShareImage({ demo, title }: { demo: string | null; title: string }) {
  const images = useRef(new Map<ShareTarget, Promise<Blob>>());
  const [busy, setBusy] = useState<ShareTarget | null>(null);
  const [failed, setFailed] = useState(false);

  const fetchImage = useCallback(
    (target: ShareTarget): Promise<Blob> => {
      let image = images.current.get(target);
      if (!image) {
        image = fetch(imageUrl(target, demo)).then((response) => {
          if (!response.ok) throw new Error(`image ${target} answered ${response.status}`);
          return response.blob();
        });
        // A failed image is asked for again next time.
        image.catch(() => images.current.delete(target));
        images.current.set(target, image);
      }
      return image;
    },
    [demo],
  );

  const prefetch = useCallback((target: ShareTarget) => void fetchImage(target).catch(() => undefined), [fetchImage]);

  const share = useCallback(
    async (target: ShareTarget) => {
      setBusy(target);
      setFailed(false);
      try {
        const blob = await fetchImage(target);
        const file = new File([blob], `cronica-2026-${target}.png`, { type: "image/png" });
        if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title });
          } catch (error) {
            const name = (error as DOMException).name;
            if (name === "AbortError") return;
            if (name === "NotAllowedError") download(file);
            else throw error;
          }
        } else {
          download(file);
        }
      } catch (error) {
        console.error("[CRONICA/SHARE] Could not share the image:", error);
        setFailed(true);
      } finally {
        setBusy(null);
      }
    },
    [fetchImage, title],
  );

  return { share, prefetch, busy, failed };
}
