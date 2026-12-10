import nodemailer from "nodemailer";

import { sendMail } from "@/lib/mailer";

const sendMessage = jest.fn().mockResolvedValue(undefined);
jest.mock("nodemailer", () => ({ __esModule: true, default: { createTransport: jest.fn(() => ({ sendMail: (...args: unknown[]) => sendMessage(...args) })) } }));
jest.mock("@/lib/env", () => ({ env: { SMTP_HOST: "smtp.example", SMTP_FROM: "DMuster <no-reply@example.test>" }, isMailConfigured: true }));

describe("sendMail logo attachment (RW-34)", () => {
  beforeEach(() => jest.clearAllMocks());

  it("attaches the logo inline when the HTML refers to it by cid, so it needs no public URL", async () => {
    await sendMail({ to: "a@example.test", subject: "s", text: "t", html: '<img src="cid:dmuster-logo">' });
    const [message] = sendMessage.mock.calls[0];
    expect(message.attachments).toHaveLength(1);
    expect(message.attachments[0]).toMatchObject({ cid: "dmuster-logo", filename: "dmuster.png", contentDisposition: "inline" });
    expect(Buffer.isBuffer(message.attachments[0].content)).toBe(true);
    expect(message.attachments[0].content.subarray(1, 4).toString()).toBe("PNG");
    expect(nodemailer.createTransport).toHaveBeenCalledTimes(1);
  });

  it("attaches nothing to a message that does not use it", async () => {
    await sendMail({ to: "a@example.test", subject: "s", text: "t", html: "<p>hi</p>" });
    expect(sendMessage.mock.calls[0][0].attachments).toEqual([]);
  });
});
