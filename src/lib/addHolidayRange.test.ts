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
});
