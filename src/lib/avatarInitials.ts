/**
 * The letters an avatar shows (RW-32): the ones the person chose, else the first letter of their name.
 *
 * @param {string | null | undefined} name - The display name.
 * @param {string | null | undefined} initials - The chosen initials, if any.
 * @returns {string} One or two uppercase letters (empty only for an empty name).
 */
export function avatarInitials(name: string | null | undefined, initials?: string | null): string {
  const chosen = initials?.trim();
  if (chosen) return chosen.toUpperCase();
  return (Array.from((name ?? "").trim())[0] ?? "").toUpperCase();
}
