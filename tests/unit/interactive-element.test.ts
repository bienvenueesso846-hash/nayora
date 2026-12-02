import { describe, expect, it } from "vitest";
import {
  defaultConfig,
  fromNormalizedBounds,
  toNormalizedBounds,
  validateElement,
} from "@/modules/editor/domain/interactive-element";

const A4 = { widthPx: 2480, heightPx: 3508 };

describe("toNormalizedBounds", () => {
  it("convertit une géométrie centrée en fractions de page", () => {
    const bounds = toNormalizedBounds(
      { left: 620, top: 877, width: 1240, height: 1754 },
      A4,
    );
    expect(bounds).toEqual({ x: 0.25, y: 0.25, width: 0.5, height: 0.5 });
  });

  it("ramène dans la page un élément poussé hors cadre", () => {
    const bounds = toNormalizedBounds(
      { left: -400, top: -900, width: 1240, height: 1754 },
      A4,
    );
    expect(bounds.x).toBe(0);
    expect(bounds.y).toBe(0);
    expect(bounds.width).toBeLessThanOrEqual(1);
    expect(bounds.height).toBeLessThanOrEqual(1);
  });

  it("ne laisse jamais dépasser le bord droit ou bas", () => {
    const bounds = toNormalizedBounds(
      { left: 2400, top: 3400, width: 1240, height: 1754 },
      A4,
    );
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(1.00001);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(1.00001);
  });

  it("garantit des dimensions strictement positives", () => {
    // Un élément réduit à néant ferait échouer le schéma Zod (width > 0) et
    // l'autosave rejetterait tout le document, pas seulement cet élément.
    const bounds = toNormalizedBounds({ left: 100, top: 100, width: 0, height: 0 }, A4);
    expect(bounds.width).toBeGreaterThan(0);
    expect(bounds.height).toBeGreaterThan(0);
  });

  it("reste stable après un aller-retour pixels → normalisé → pixels", () => {
    const original = { left: 431, top: 655, width: 900, height: 320 };
    const normalized = toNormalizedBounds(original, A4);
    const restored = fromNormalizedBounds(normalized, A4);
    expect(Math.abs(restored.left - original.left)).toBeLessThan(1);
    expect(Math.abs(restored.top - original.top)).toBeLessThan(1);
    expect(Math.abs(restored.width - original.width)).toBeLessThan(1);
    expect(Math.abs(restored.height - original.height)).toBeLessThan(1);
  });

  it("survit à une page de dimensions absurdes sans NaN", () => {
    const bounds = toNormalizedBounds({ left: 10, top: 10, width: 10, height: 10 }, {
      widthPx: 0,
      heightPx: 0,
    });
    expect(Number.isFinite(bounds.x)).toBe(true);
    expect(Number.isFinite(bounds.width)).toBe(true);
  });
});

describe("validateElement", () => {
  it("accepte un QR sans configuration : il encode l'adresse du cahier", () => {
    expect(validateElement("QR", { label: "Scanner", config: {} })).toEqual([]);
  });

  it("refuse un libellé vide", () => {
    const issues = validateElement("QR", { label: "   ", config: {} });
    expect(issues).toHaveLength(1);
    expect(issues[0]?.field).toBe("label");
  });

  it("refuse un lien sans protocole", () => {
    const issues = validateElement("LINK", { label: "Voir", config: { url: "exemple.fr" } });
    expect(issues).toHaveLength(1);
    expect(issues[0]?.field).toBe("url");
  });

  it("accepte un lien https", () => {
    expect(
      validateElement("LINK", { label: "Voir", config: { url: "https://exemple.fr/offre" } }),
    ).toEqual([]);
  });

  it("accepte un numéro WhatsApp formaté comme on le lit sur une carte", () => {
    expect(
      validateElement("BUTTON_WHATSAPP", {
        label: "WhatsApp",
        config: { phone: "+33 6 12 34 56 78", message: "Bonjour" },
      }),
    ).toEqual([]);
  });

  it("refuse un numéro trop court pour être joignable", () => {
    const issues = validateElement("BUTTON_WHATSAPP", {
      label: "WhatsApp",
      config: { phone: "1234", message: "" },
    });
    expect(issues).toHaveLength(1);
    expect(issues[0]?.field).toBe("phone");
  });

  it("refuse un message WhatsApp démesuré", () => {
    const issues = validateElement("BUTTON_WHATSAPP", {
      label: "WhatsApp",
      config: { phone: "33612345678", message: "x".repeat(301) },
    });
    expect(issues[0]?.message).toContain("300");
  });
});

describe("defaultConfig", () => {
  it("fournit un champ message exploitable pour WhatsApp", () => {
    expect(defaultConfig("BUTTON_WHATSAPP")).toHaveProperty("message");
  });

  it("ne pré-remplit aucune URL : une valeur inventée serait publiée telle quelle", () => {
    expect(defaultConfig("LINK")).toEqual({ url: "" });
    expect(defaultConfig("VIDEO")).toEqual({ url: "" });
  });
});
