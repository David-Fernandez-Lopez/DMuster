import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import ConfirmDialog from "./ConfirmDialog";

// RW-11 · the confirmation dialog: a native <dialog> named by its question, Cancel and the action.

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => (key === "common.cancel" ? "Cancelar" : key) }) }));

const base = {
  open: true,
  title: "¿Quitar a Ana de Vampiro?",
  impact: "Sus críticos y pifias se conservan.",
  confirmLabel: "Quitar jugador",
  onConfirm: () => {},
  onCancel: () => {},
};
const html = (extra = {}) => renderToStaticMarkup(createElement(ConfirmDialog, { ...base, ...extra }));

describe("ConfirmDialog", () => {
  it("renders nothing while closed", () => {
    expect(html({ open: false })).toBe("");
  });

  it("is a <dialog> named by its question and described by its impact line", () => {
    const out = html();
    expect(out.startsWith("<dialog")).toBe(true);
    const labelled = /aria-labelledby="([^"]+)"/.exec(out)![1];
    const described = /aria-describedby="([^"]+)"/.exec(out)![1];
    expect(out).toContain(`id="${labelled}"`);
    expect(out).toContain(`id="${described}"`);
    expect(out).toContain("¿Quitar a Ana de Vampiro?");
    expect(out).toContain("Sus críticos y pifias se conservan.");
  });

  it("offers Cancel and the action in dangerSolid", () => {
    const out = html();
    expect(out).toContain("Cancelar");
    expect(out).toContain("dm-btn-danger-solid");
    expect(out).toContain("Quitar jugador");
  });

  it("shows loading and disables both buttons while the action runs", () => {
    const out = html({ pending: true });
    expect(out).toContain("common.loading");
    expect(out.match(/disabled=""/g)).toHaveLength(2);
  });

  it("announces a failure inside the dialog", () => {
    expect(html({ error: "No se pudo quitar." })).toMatch(/role="alert"[^>]*>No se pudo quitar\./);
  });
});
