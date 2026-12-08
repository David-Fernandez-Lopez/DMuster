import Logo from "@/components/ui/Logo";
import Rune from "@/components/ui/Rune";
import Wood from "@/components/ui/Wood";

/**
 * The wooden header of the access screens (RW-27): the mark, the app's name as the page's `h1`, three runes and the motto.
 *
 * @param {{ title: string; motto: string }} props - The app's name and the translated motto.
 * @returns {JSX.Element}
 */
export default function AuthHeader({ title, motto }: { title: string; motto: string }) {
  return (
    <Wood className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] p-6 text-center">
      <Logo tone="wood" className="h-14 w-14" />
      <h1 className="dm-wood-text font-display text-title font-semibold text-wood-ink">{title}</h1>
      <span aria-hidden="true" className="flex gap-3">
        <Rune name="fehu" size={18} />
        <Rune name="ingwaz" size={18} />
        <Rune name="gebo" size={18} />
      </span>
      <p className="text-ui text-wood-muted">{motto}</p>
    </Wood>
  );
}
