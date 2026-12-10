import nodemailer, { type Transporter } from "nodemailer";

import { readFileSync } from "node:fs";
import path from "node:path";

import { LOGO_CID } from "@/lib/email/emailTemplate";
import { env, isMailConfigured } from "@/lib/env";

let logo: Buffer | null = null;
let transporter: Transporter | null = null;

/**
 * Lazily builds the shared SMTP transport from the validated environment.
 *
 * @returns {Transporter} The reusable transport.
 * @throws {Error} If mail is not configured (callers must check `isMailConfigured`).
 */
function getTransporter(): Transporter {
  if (!isMailConfigured) {
    throw new Error("[MAIL/CONFIG] SMTP is not configured.");
  }
  transporter ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT ?? 587,
    secure: env.SMTP_SECURE ?? false,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    // Fail fast: the request handler awaits this, and a hung relay must not
    // hold a form submission open.
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return transporter;
}

/**
 * Sends one email through the configured SMTP relay, with the logo attached inline when the HTML refers to it.
 *
 * @param {{ to: string; subject: string; text: string; html: string }} message - Recipient and content.
 * @returns {Promise<void>} Resolves once the relay accepted the message.
 * @throws {Error} If mail is unconfigured or the relay rejects/fails.
 */
export async function sendMail(message: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  // A message that references the logo by `cid:` carries the image with it, inline: nothing to load from our server, so it shows
  // wherever the mail is read, a localhost or LAN deployment included.
  const attachments = message.html.includes(`cid:${LOGO_CID}`)
    ? [
        {
          filename: "dmuster.png",
          content: (logo ??= readFileSync(path.join(process.cwd(), "public", "icons", "icon-192.png"))),
          cid: LOGO_CID,
          contentDisposition: "inline" as const,
        },
      ]
    : [];
  await getTransporter().sendMail({ from: env.SMTP_FROM, ...message, attachments });
}
