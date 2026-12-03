"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { dismissCronicaBanner, ENTRY_YEAR } from "@/lib/cronica/entryService";

/**
 * Closes the Crónica banner for the signed-in user, for good and on every
 * device (stored on their account). The user is always the session's, never a
 * parameter.
 *
 * @returns {Promise<{ error?: string }>} An error key on failure, or empty on success.
 */
export async function closeCronicaBanner(): Promise<{ error?: string }> {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  try {
    await dismissCronicaBanner(session.user.id, ENTRY_YEAR);
  } catch (error) {
    console.error("[CRONICA/BANNER] Failed to close the banner:", error);
    return { error: "cronica.errors.unknown" };
  }
  revalidatePath("/", "layout");
  return {};
}
