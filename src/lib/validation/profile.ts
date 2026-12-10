import { z } from "zod";

import { fitsPasswordLimit, PASSWORD_MIN_LENGTH } from "@/lib/validation/auth";
import { displayNameField } from "@/lib/validation/invitation";

/**
 * State returned by the profile server actions to the client form.
 * `error` holds an i18n key when the update fails, translated client-side.
 * `fieldErrors` maps a field name to an i18n key, same shape as `AuthFormState`.
 */
export type ProfileActionState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

/**
 * Password change payload. The current password is required so a browser left
 * open on someone else's screen cannot be used to lock its owner out; the new
 * one reuses the same minimum length every other password in the app is held
 * to, and must be confirmed to catch a typo that would otherwise lock the user
 * out of an account whose sessions this very action is about to end.
 */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { error: "auth.errors.required" }),
    newPassword: z
      .string()
      .min(PASSWORD_MIN_LENGTH, { error: "auth.errors.passwordTooShort" })
      .refine(fitsPasswordLimit, { error: "auth.errors.passwordTooLong" }),
    confirmPassword: z.string().min(1, { error: "auth.errors.required" }),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    error: "auth.errors.passwordMismatch",
    path: ["confirmPassword"],
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    error: "profile.errors.samePassword",
    path: ["newPassword"],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/**
 * Payload for editing who you are (RW-32): the display name and the avatar's one or two letters. Blank initials mean "use the
 * first letter of the name" and are stored as `null`; the letters are stored uppercase.
 */
export const profileIdentitySchema = z.object({
  name: displayNameField,
  initials: z
    .string()
    .trim()
    .regex(/^\p{L}{0,2}$/u, { error: "profile.errors.initialsInvalid" })
    .transform((value) => (value === "" ? null : value.toUpperCase()))
    .nullish()
    .transform((value) => value ?? null),
});

export type ProfileIdentityInput = z.infer<typeof profileIdentitySchema>;
