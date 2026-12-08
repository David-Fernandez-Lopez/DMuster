import { visibleDays } from "@/lib/availabilityView";

describe("visibleDays", () => {
  const days = ["2026-12-11", "2026-12-12", "2026-12-13"];
  const responses = { "2026-12-11": "YES", "2026-12-12": "NO" };

  it("keeps in «Pendientes» the unanswered days and the ones on their way out", () => {
    expect(visibleDays(days, responses, "pending", new Set())).toEqual(["2026-12-13"]);
    expect(visibleDays(days, responses, "pending", new Set(["2026-12-12"]))).toEqual(["2026-12-12", "2026-12-13"]);
  });

  it("shows everything in «Todas»", () => {
    expect(visibleDays(days, responses, "all", new Set())).toEqual(days);
  });
});
