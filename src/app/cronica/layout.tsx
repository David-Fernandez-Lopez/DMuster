import { almendraDisplay, cinzelDecorative, manropeCronica } from "./fonts";

/**
 * Layout of every Crónica route (`/cronica/…`). Its only job for now (CR-01) is
 * to scope the Crónica's own typefaces to these routes: the font variables
 * `--font-cinzel-decorative`, `--font-almendra-display` and
 * `--font-manrope-cronica` exist only inside
 * it, so the rest of the app never downloads them. It adds no page of its own;
 * the viewer arrives with CR-07 and the opening date with CR-09.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export default function CronicaLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`${cinzelDecorative.variable} ${almendraDisplay.variable} ${manropeCronica.variable} contents`}>{children}</div>;
}
