import { confirmSessionSchema, updateSessionSchema } from "@/lib/validation/confirmedSession";

const CONFIRM = { campaignId: "c1", date: "2026-12-18" };

describe("mode and location (RW-30)", () => {
  it("accepts a mode and a place, and cuts the surrounding spaces", () => {
    const parsed = confirmSessionSchema.parse({ ...CONFIRM, mode: "IN_PERSON", location: "  Casa de Paola " });
    expect(parsed.mode).toBe("IN_PERSON");
    expect(parsed.location).toBe("Casa de Paola");
  });

  it("leaves both optional and turns a blank place into null", () => {
    const bare = confirmSessionSchema.parse(CONFIRM);
    expect(bare.mode ?? null).toBeNull();
    expect(bare.location ?? null).toBeNull();
    expect(confirmSessionSchema.parse({ ...CONFIRM, mode: null, location: "   " }).location).toBeNull();
  });

  it("refuses an unknown mode, a place over 120 characters and a line break", () => {
    const error = (extra: object) => {
      const result = confirmSessionSchema.safeParse({ ...CONFIRM, ...extra });
      return result.success ? null : result.error.issues[0].message;
    };
    expect(error({ mode: "HYBRID" })).toBe("sessions.errors.invalidMode");
    expect(error({ location: "x".repeat(121) })).toBe("sessions.errors.locationTooLong");
    expect(error({ location: "a\nb" })).toBe("sessions.errors.invalidLocation");
    expect(confirmSessionSchema.safeParse({ ...CONFIRM, location: "x".repeat(120) }).success).toBe(true);
  });

  it("is a full replace when editing: leaving them out clears them", () => {
    expect(updateSessionSchema.parse({})).toMatchObject({ mode: null, location: null });
    expect(updateSessionSchema.parse({ mode: "ONLINE", location: "Discord" })).toMatchObject({
      mode: "ONLINE",
      location: "Discord",
    });
  });
});
