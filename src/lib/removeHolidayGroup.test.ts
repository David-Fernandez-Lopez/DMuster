import { removeHolidayGroup } from "@/lib/holidayService";
import { prisma } from "@/lib/prisma";

jest.mock("@/generated/prisma/client", () => ({ Prisma: {} }));
jest.mock("@/lib/prisma", () => ({ prisma: { $transaction: jest.fn() } }));
jest.mock("@/lib/today", () => ({ todayIso: () => "2026-12-08" }));

const transaction = prisma.$transaction as unknown as jest.Mock;
const day = (iso: string, id: string) => ({ id, date: new Date(`${iso}T00:00:00.000Z`) });

let tx: {
  holiday: { findUnique: jest.Mock; findMany: jest.Mock; deleteMany: jest.Mock };
  confirmedSession: { count: jest.Mock };
};

describe("removeHolidayGroup", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "info").mockImplementation(() => {});
    tx = {
      holiday: { findUnique: jest.fn(), findMany: jest.fn(), deleteMany: jest.fn().mockResolvedValue({ count: 4 }) },
      confirmedSession: { count: jest.fn().mockResolvedValue(0) },
    };
    transaction.mockImplementation((callback: (client: typeof tx) => unknown) => callback(tx));
  });

  // 2026-12-24 is a Thursday: the rest of the range are Friday to Sunday.
  const group = [day("2026-12-24", "a"), day("2026-12-25", "b"), day("2026-12-26", "c"), day("2026-12-27", "d")];

  it("removes every day of the group", async () => {
    tx.holiday.findUnique.mockResolvedValue({ groupId: "g1" });
    tx.holiday.findMany.mockResolvedValue(group);
    await expect(removeHolidayGroup("b", "actor")).resolves.toEqual({ ok: true, removed: 4 });
    expect(tx.holiday.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { groupId: "g1" } }));
    expect(tx.holiday.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ["a", "b", "c", "d"] } } });
  });

  it("removes none while a session depends on a Monday to Thursday of the group", async () => {
    tx.holiday.findUnique.mockResolvedValue({ groupId: "g1" });
    tx.holiday.findMany.mockResolvedValue(group);
    tx.confirmedSession.count.mockResolvedValue(1);
    await expect(removeHolidayGroup("a", "actor")).resolves.toEqual({ ok: false, error: "holidays.errors.hasSessions" });
    expect(tx.holiday.deleteMany).not.toHaveBeenCalled();
    // Only the Thursday is looked up: Friday to Sunday never block.
    expect(tx.confirmedSession.count).toHaveBeenCalledWith({
      where: { date: { in: [group[0].date] }, cancelledAt: null },
    });
  });

  it("is not blocked by sessions on a group of only Friday to Sunday days", async () => {
    tx.holiday.findUnique.mockResolvedValue({ groupId: "g2" });
    tx.holiday.findMany.mockResolvedValue(group.slice(1));
    tx.holiday.deleteMany.mockResolvedValue({ count: 3 });
    await expect(removeHolidayGroup("c", "actor")).resolves.toEqual({ ok: true, removed: 3 });
    expect(tx.confirmedSession.count).not.toHaveBeenCalled();
  });

  it("removes just the one day of a holiday that came alone, and reports a missing one", async () => {
    tx.holiday.findUnique.mockResolvedValue({ groupId: null });
    tx.holiday.findMany.mockResolvedValue([group[0]]);
    tx.holiday.deleteMany.mockResolvedValue({ count: 1 });
    await expect(removeHolidayGroup("a", "actor")).resolves.toEqual({ ok: true, removed: 1 });
    expect(tx.holiday.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "a" } }));

    tx.holiday.findUnique.mockResolvedValue(null);
    await expect(removeHolidayGroup("x", "actor")).resolves.toEqual({ ok: false, error: "holidays.errors.notFound" });
  });
});
