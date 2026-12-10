import { prisma } from "@/lib/prisma";
import { updateUserIdentity } from "@/lib/userService";

jest.mock("@/generated/prisma/client", () => ({ Prisma: {} }));
jest.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: jest.fn(), update: jest.fn() } } }));
jest.mock("@/i18n/server", () => ({ getLocale: jest.fn().mockResolvedValue("es") }));

const findUnique = prisma.user.findUnique as unknown as jest.Mock;
const update = prisma.user.update as unknown as jest.Mock;

describe("updateUserIdentity (RW-32)", () => {
  let info: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    info = jest.spyOn(console, "info").mockImplementation(() => {});
    update.mockResolvedValue({ id: "u1" });
  });

  it("updates and leaves one audit line with only what changed", async () => {
    findUnique.mockResolvedValue({ name: "Ana", initials: null });
    await expect(updateUserIdentity("u1", { name: "Ana B.", initials: "AB" })).resolves.toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "u1" }, data: { name: "Ana B.", initials: "AB" } }));
    const line = info.mock.calls[0][0] as string;
    expect(line).toContain("[PROFILE/IDENTITY] user u1");
    expect(line).toContain('name "Ana" -> "Ana B."');
    expect(line).toContain("initials auto -> AB");
  });

  it("logs only the field that changed", async () => {
    findUnique.mockResolvedValue({ name: "Ana", initials: "AB" });
    await updateUserIdentity("u1", { name: "Ana", initials: null });
    const line = info.mock.calls[0][0] as string;
    expect(line).toContain("initials AB -> auto");
    expect(line).not.toContain("name ");
  });

  it("writes and logs nothing when nothing changed", async () => {
    findUnique.mockResolvedValue({ name: "Ana", initials: null });
    await expect(updateUserIdentity("u1", { name: "Ana", initials: null })).resolves.toEqual({ ok: true });
    expect(update).not.toHaveBeenCalled();
    expect(info).not.toHaveBeenCalled();
  });

  it("reports an unknown user and a database failure as errors", async () => {
    findUnique.mockResolvedValue(null);
    await expect(updateUserIdentity("nope", { name: "Ana", initials: null })).resolves.toEqual({ ok: false, error: "profile.errors.unknown" });
    jest.spyOn(console, "error").mockImplementation(() => {});
    findUnique.mockRejectedValue(new Error("down"));
    await expect(updateUserIdentity("u1", { name: "Ana", initials: null })).resolves.toEqual({ ok: false, error: "profile.errors.unknown" });
  });
});
