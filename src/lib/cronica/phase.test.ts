import { envSchema } from "@/lib/envSchema";

import { cronicaPhase } from "./phase";

const OPENS = "2026-12-28T00:00:00+01:00";
const CLOSES = "2027-02-01T00:00:00+01:00";
const phase = (iso: string) => cronicaPhase(new Date(iso), OPENS, CLOSES);

describe("cronicaPhase", () => {
  it("is closed before the opening, up to its last second", () => {
    expect(phase("2026-11-30T12:00:00+01:00")).toBe("closed");
    expect(phase("2026-12-27T23:59:59+01:00")).toBe("closed");
  });

  it("opens on 28-12 at midnight in Madrid", () => {
    expect(phase("2026-12-28T00:00:00+01:00")).toBe("entry");
    expect(phase("2026-12-27T23:00:00Z")).toBe("entry"); // the same instant in UTC
  });

  it("keeps the entry period through the whole of 31-01", () => {
    expect(phase("2027-01-15T10:00:00+01:00")).toBe("entry");
    expect(phase("2027-01-31T23:59:59+01:00")).toBe("entry");
  });

  it("becomes the archive on 1-02 and stays that way", () => {
    expect(phase("2027-02-01T00:00:00+01:00")).toBe("archive");
    expect(phase("2027-06-01T00:00:00+02:00")).toBe("archive");
    expect(phase("2030-01-01T00:00:00+01:00")).toBe("archive");
  });

  it("follows other dates, as the e2e and local runs set them", () => {
    const now = new Date("2026-06-01T00:00:00Z");
    expect(cronicaPhase(now, "2026-01-01T00:00:00+01:00", "2099-01-01T00:00:00+01:00")).toBe("entry");
    expect(cronicaPhase(now, "2026-01-01T00:00:00+01:00", "2026-03-01T00:00:00+01:00")).toBe("archive");
  });
});

describe("the dates in the environment", () => {
  const base = {
    DATABASE_URL: "mysql://u:p@localhost:3306/db",
    AUTH_SECRET: "x".repeat(40),
    AUTH_URL: "http://localhost:3000",
  };
  const parse = (extra: Record<string, string>) => envSchema.safeParse({ ...base, ...extra });

  it("defaults to 28-12-2026 and 1-02-2027", () => {
    const result = parse({});
    expect(result.success && [result.data.CRONICA_2026_OPENS_AT, result.data.CRONICA_2026_CLOSES_AT]).toEqual([OPENS, CLOSES]);
  });

  it("treats blank values as unset", () => {
    expect(parse({ CRONICA_2026_OPENS_AT: "", CRONICA_2026_CLOSES_AT: "" }).success).toBe(true);
  });

  it("refuses a date without an offset, or not a date", () => {
    expect(parse({ CRONICA_2026_OPENS_AT: "2026-12-28" }).success).toBe(false);
    expect(parse({ CRONICA_2026_OPENS_AT: "2026-12-28T00:00:00" }).success).toBe(false);
    expect(parse({ CRONICA_2026_CLOSES_AT: "soon" }).success).toBe(false);
  });

  it("refuses an end that is not after the opening", () => {
    expect(parse({ CRONICA_2026_OPENS_AT: "2027-03-01T00:00:00+01:00" }).success).toBe(false);
    expect(parse({ CRONICA_2026_OPENS_AT: CLOSES }).success).toBe(false);
  });
});
