import { hidesRollsOf } from "@/lib/diceVisibility";

describe("hidesRollsOf", () => {
  it("hides a DM's rolls only while the campaign does not show them", () => {
    expect(hidesRollsOf({ showDmRolls: false }, "DM")).toBe(true);
    expect(hidesRollsOf({ showDmRolls: true }, "DM")).toBe(false);
  });

  it("never hides a player's rolls", () => {
    expect(hidesRollsOf({ showDmRolls: false }, "PLAYER")).toBe(false);
    expect(hidesRollsOf({ showDmRolls: true }, "PLAYER")).toBe(false);
  });

  it("keeps the rolls of someone who has left the campaign", () => {
    expect(hidesRollsOf({ showDmRolls: false }, null)).toBe(false);
  });
});
