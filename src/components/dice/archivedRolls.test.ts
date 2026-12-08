import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import DiceEventItemActions from "./DiceEventItemActions";

// RW-15 · an archived campaign's log is read-only: its entries offer no Edit nor Delete.

jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: "es" } }) }));
jest.mock("./DiceEventFormModal", () => () => null);
jest.mock("./useDeleteRoll", () => ({ useDeleteRoll: () => () => {} }));
jest.mock("@/components/ui/toast/ToastProvider", () => ({ useHiddenIds: () => new Set() }));

/** Renders the actions of one entry of a campaign that is or is not archived. */
const render = (archived: boolean) =>
  renderToStaticMarkup(
    createElement(DiceEventItemActions, {
      event: { id: "e1" },
      campaign: { id: "c1", archived },
      viewerId: "u1",
      today: "2026-12-07",
    } as unknown as ComponentProps<typeof DiceEventItemActions>),
  );

describe("roll entry actions", () => {
  it("offers Edit and Delete on a live campaign", () => {
    expect(render(false)).toContain("diceEvents.edit");
    expect(render(false)).toContain("diceEvents.delete");
  });

  it("offers nothing on an archived one", () => {
    expect(render(true)).toBe("");
  });
});
