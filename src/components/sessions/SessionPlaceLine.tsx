"use client";

import { useTranslation } from "react-i18next";

import type { SessionMode } from "@/generated/prisma/enums";
import Icon from "@/components/ui/Icon";
import { sessionPlace } from "@/lib/sessionPlace";

interface SessionPlaceLineProps {
  session: { mode: SessionMode | null; location: string | null };
  /** Extra classes: colour and spacing of the line. */
  className?: string;
}

/**
 * «Presencial · Casa de Paola» under a session's time, with the map-pin icon. Renders nothing when the
 * DM said neither how nor where (RW-30).
 *
 * @param {SessionPlaceLineProps} props
 * @returns {JSX.Element | null}
 */
export default function SessionPlaceLine({ session, className = "text-ui text-ink-muted" }: SessionPlaceLineProps) {
  const { t } = useTranslation();
  const line = sessionPlace(session, t);
  if (!line) return null;

  return (
    <p data-session-place className={`flex items-start gap-1.5 ${className}`}>
      <Icon name="map-pin" className="mt-0.5 h-4 w-4" />
      <span className="min-w-0 break-words">{line}</span>
    </p>
  );
}
