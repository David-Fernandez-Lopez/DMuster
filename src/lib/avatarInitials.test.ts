import { avatarInitials } from "@/lib/avatarInitials";

describe("avatarInitials", () => {
  it("uses the chosen letters, uppercased", () => {
    expect(avatarInitials("Ana", "xy")).toBe("XY");
    expect(avatarInitials("Ana", "É")).toBe("É");
  });

  it("falls back to the first letter of the name", () => {
    expect(avatarInitials("ángela")).toBe("Á");
    expect(avatarInitials("Ana", null)).toBe("A");
    expect(avatarInitials("Ana", "  ")).toBe("A");
  });

  it("is empty for an empty name and no initials", () => {
    expect(avatarInitials("", null)).toBe("");
    expect(avatarInitials(undefined)).toBe("");
  });
});
