import { sessionPlace } from "@/lib/sessionPlace";

const t = (key: string) => ({ "sessions.mode.IN_PERSON": "Presencial", "sessions.mode.ONLINE": "Online" })[key] ?? key;

describe("sessionPlace", () => {
  it("joins the mode and the place", () => {
    expect(sessionPlace({ mode: "IN_PERSON", location: "Casa de Paola" }, t)).toBe("Presencial · Casa de Paola");
  });

  it("says just the mode or just the place", () => {
    expect(sessionPlace({ mode: "ONLINE", location: null }, t)).toBe("Online");
    expect(sessionPlace({ mode: null, location: "Un bar" }, t)).toBe("Un bar");
  });

  it("says nothing when neither is set", () => {
    expect(sessionPlace({ mode: null, location: null }, t)).toBeNull();
    expect(sessionPlace({ mode: null, location: "" }, t)).toBeNull();
  });
});
