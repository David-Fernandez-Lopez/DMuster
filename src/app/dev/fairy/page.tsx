import { notFound } from "next/navigation";

import FairyLab from "@/components/fairy/FairyLab";

/**
 * Development-only workbench of the companion fairy (FA-01): her poses at a large size and buttons that force each
 * behaviour, to tune the drawing and the speeds in both themes. Answers 404 in production.
 *
 * @returns {JSX.Element}
 */
export default function FairyWorkbenchPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-list flex-col gap-8 px-4 py-8">
      <h1 className="font-display text-title text-ground-ink">Hada acompañante</h1>
      <FairyLab />
    </main>
  );
}
