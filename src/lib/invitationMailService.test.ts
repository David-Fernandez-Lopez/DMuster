import { sendInvitationEmail } from "@/lib/invitationMailService";
import { sendMail } from "@/lib/mailer";

const env = { configured: true };
jest.mock("@/lib/env", () => ({
  env: { AUTH_URL: "https://dmuster.example" },
  get isMailConfigured() {
    return env.configured;
  },
}));
jest.mock("@/lib/mailer", () => ({ sendMail: jest.fn() }));

const send = sendMail as jest.Mock;
const input = {
  to: "irene@example.test",
  locale: "es" as const,
  inviterName: "Paola",
  campaignName: "Academia",
  link: "https://dmuster.example/invite/tok",
};

describe("sendInvitationEmail (RW-34)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    env.configured = true;
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  it("sends the templated message to the invitee", async () => {
    send.mockResolvedValue(undefined);
    await expect(sendInvitationEmail(input)).resolves.toBe("sent");
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ to: "irene@example.test", subject: "Paola te invita a su mesa «Academia»", html: expect.stringContaining(input.link) }),
    );
  });

  it("reports a failed send without throwing, so the invitation still stands", async () => {
    send.mockRejectedValue(new Error("relay down"));
    await expect(sendInvitationEmail(input)).resolves.toBe("failed");
  });

  it("does nothing without SMTP", async () => {
    env.configured = false;
    await expect(sendInvitationEmail(input)).resolves.toBe("disabled");
    expect(send).not.toHaveBeenCalled();
  });
});
