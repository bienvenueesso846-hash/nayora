import { describe, expect, it } from "vitest";
import { DEFAULT_BRAND, toBrandTokens } from "@/modules/brand/domain/brand-tokens";

const COLORS = [
  { name: "Or", hex: "#c6a15b", cmyk: [0, 20, 54, 22], role: "primary" },
  { name: "Encre", hex: "#0C0E13", role: "neutral" },
  { name: "Or", hex: "#c6a15b" },
];

const FONTS = [
  { family: "Georgia", role: "display", weights: [400, 700] },
  { family: "Inter", role: "body", weights: [400] },
];

describe("toBrandTokens", () => {
  it("normalise les couleurs en majuscules et déduplique", () => {
    const tokens = toBrandTokens(COLORS, FONTS);
    expect(tokens.palette).toEqual(["#C6A15B", "#0C0E13"]);
  });

  it("respecte les rôles display et body des polices", () => {
    const tokens = toBrandTokens(COLORS, FONTS);
    expect(tokens.displayFont).toBe("Georgia");
    expect(tokens.bodyFont).toBe("Inter");
    expect(tokens.fonts).toEqual(["Georgia", "Inter"]);
  });

  it("écarte une couleur mal formée sans perdre les autres", () => {
    // Une valeur venue d'un JSON édité à la main ne doit pas casser le panneau.
    const tokens = toBrandTokens([{ hex: "or" }, { hex: "#123456" }], FONTS);
    expect(tokens.palette).toEqual(["#123456"]);
  });

  it("retombe sur les valeurs par défaut si le contenu n'est pas un tableau", () => {
    const tokens = toBrandTokens("pas un tableau", { family: "Inter" });
    expect(tokens.palette).toEqual(DEFAULT_BRAND.palette);
    expect(tokens.fonts).toEqual(DEFAULT_BRAND.fonts);
  });

  it("retombe sur les valeurs par défaut sur des tableaux vides", () => {
    const tokens = toBrandTokens([], []);
    expect(tokens.palette).toEqual(DEFAULT_BRAND.palette);
    expect(tokens.displayFont).toBe(DEFAULT_BRAND.displayFont);
  });

  it("borne la palette et la liste de polices", () => {
    const many = Array.from({ length: 12 }, (_, index) => ({ hex: `#00000${index % 10}` }));
    const tokens = toBrandTokens(many, many.map((_, index) => ({ family: `F${index}` })));
    expect(tokens.palette.length).toBeLessThanOrEqual(8);
    expect(tokens.fonts.length).toBeLessThanOrEqual(6);
  });

  it("préfère la première famille déclarée quand aucun rôle n'est précisé", () => {
    const tokens = toBrandTokens(COLORS, [{ family: "Sora" }]);
    expect(tokens.bodyFont).toBe("Sora");
    expect(tokens.displayFont).toBe("Sora");
  });
});
