import { addHolidayRange } from "@/lib/holidayService";
import { prisma } from "@/lib/prisma";

jest.mock("@/generated/prisma/client", () => ({ Prisma: {} }));
jest.mock("@/lib/prisma", () => ({ prisma: { holiday: { createMany: jest.fn() } } }));
jest.mock("@/lib/today", () => ({ todayIso: () => "2026-12-08" }));

const createMany = prisma.holiday.createMany as jest.Mock;

describe("addHolidayRange", () => {
  beforeEach(() => createMany.mockReset());

  it("stores only the weekdays, skipping the ones already there", async () => {
    createMany.mockResolvedValue({ count: 2 });
    await expect(addHolidayRange("2026-12-24", "2026-12-28", "dm")).resolves.toEqual({ ok: true, added: 2 });
    const { data, skipDuplicates } = createMany.mock.calls[0][0];
    expect(data.map((row: { date: Date }) => row.date.toISOString().slice(0, 10))).toEqual(["2026-12-24", "2026-12-28"]);
    expect(skipDuplicates).toBe(true);
  });

  it("reports a range whose days all exist as a duplicate", async () => {
    createMany.mockResolvedValue({ count: 0 });
    await expect(addHolidayRange("2026-12-24", "2026-12-24", "dm")).resolves.toEqual({
      ok: false,
      error: "holidays.errors.duplicate",
    });
  });

  it("with a name stores every day, one name and one group for all", async () => {
    createMany.mockResolvedValue({ count: 4 });
    await addHolidayRange("2026-12-24", "2026-12-27", "dm", "Navidad");
    const { data } = createMany.mock.calls[0][0];
    expect(data).toHaveLength(4);
    expect(new Set(data.map((row: { name: string }) => row.name))).toEqual(new Set(["Navidad"]));
    const groups = new Set(data.map((row: { groupId: string }) => row.groupId));
    expect(groups.size).toBe(1);
    expect([...groups][0]).toEqual(expect.any(String));
  });

  it("gives a range that stores a single day no group", async () => {
    createMany.mockResolvedValue({ count: 1 });
    await addHolidayRange("2026-12-24", "2026-12-26", "dm");
    expect(createMany.mock.calls[0][0].data[0].groupId).toBeNull();
  });
});
