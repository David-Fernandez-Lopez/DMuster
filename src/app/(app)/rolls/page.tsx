import { redirect } from "next/navigation";

/**
 * The global log is gone (RW-18): each campaign has its own. Old links and bookmarks land on the campaigns.
 */
export default function RollsRedirect() {
  redirect("/campaigns");
}
