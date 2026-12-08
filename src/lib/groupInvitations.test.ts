import { groupInvitations } from "@/lib/invitation";

describe("groupInvitations", () => {
  it("keeps pending apart from accepted, and puts expired and revoked together", () => {
    const list = (["accepted", "pending", "revoked", "expired", "pending"] as const).map((status, id) => ({ id, status }));
    const { pending, accepted, closed } = groupInvitations(list);
    expect([pending, accepted, closed].map((group) => group.map((item) => item.id))).toEqual([[1, 4], [0], [2, 3]]);
  });
});
