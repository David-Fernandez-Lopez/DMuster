"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { ANNOUNCEMENT_KEYS } from "@/lib/fairy/announcements";
import { markAnnouncementSeen } from "@/lib/fairy/announcementService";

const keySchema = z.enum(ANNOUNCEMENT_KEYS);

/**
 * Marks one of Nat's announcements (FA-02) as read by the signed-in user, for good and on every device. The user is always
 * the session's, never a parameter; the key must be one of the catalogue's. Nothing is revalidated: the client has
 * already dropped the announcement, and the layout reads the list afresh on the next load.
 *
 * @param {unknown} key - The announcement's key, from the client.
 * @returns {Promise<{ error?: string }>} An error key on failure, or empty on success.
 */
export async function readAnnouncement(key: unknown): Promise<{ error?: string }> {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const parsed = keySchema.safeParse(key);
  if (!parsed.success) {
    return { error: "fairy.errors.seen" };
  }

  try {
    await markAnnouncementSeen(session.user.id, parsed.data);
  } catch (error) {
    console.error("[FAIRY/SEEN] Failed to mark the announcement as read:", error);
    return { error: "fairy.errors.seen" };
  }
  return {};
}
