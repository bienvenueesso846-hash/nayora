import { describe, expect, it } from "vitest";
import {
  FORMAT_PRESETS,
  PRINT_DPI,
  mmToPx,
  pxToMm,
  safeAreaRect,
  toRenderSpec,
} from "@/config/formats";
import {
  bottom,
  center,
  clampToPage,
  containsRect,
  fromNormalized,
  fromTwoPoints,
  gapBetween,
  intersection,
  rect,
  right,
  rotatedBounds,
  toNormalized,
} from "@/modules/editor/domain/geometry";

// `safeAreaRect`/`toRenderSpec` vivent dans formats ; le reste dans geometry.
// On importe depuis les deux pour vérifier que les unités restent cohérentes.

describe("conversions d'unités", () => {
  it("convertit A4 en pixels print exacts", () => {
    // 210 mm à 300 DPI = 2480,31 px → la valeur canonique du schéma.
    expect(mmToPx(210, PRINT_DPI)).toBe(2480);
    expect(mmToPx(297, PRINT_DPI)).toBe(3508);
  });

  it("fait l'aller-retour mm → px → mm sans dérive perceptible", () => {
    // L'arrondi au pixel entier à 300 DPI vaut 0,085 mm au pire : on tolère
    // 0,1 mm, seuil en dessous duquel aucune coupe ne se voit.
    expect(pxToMm(mmToPx(210, 300), 300)).toBeCloseTo(210, 1);
  });

  it("produit un RenderSpec cohérent avec les défauts du schéma", () => {
    const spec = toRenderSpec(FORMAT_PRESETS.A4);
    expect(spec).toMatchObject({ widthPx: 2480, heightPx: 3508, dpi: 300, bleedMm: 3 });
  });

  it("inverse largeur et hauteur en paysage", () => {
    const spec = toRenderSpec(FORMAT_PRESETS.A4, { orientation: "LANDSCAPE" });
    expect(spec.widthPx).toBe(3508);
    expect(spec.heightPx).toBe(2480);
  });

  it("force le carré même si on demande du paysage", () => {
    const spec = toRenderSpec(FORMAT_PRESETS.SQUARE, { orientation: "LANDSCAPE" });
    expect(spec.widthPx).toBe(spec.heightPx);
  });

  it("calcule une zone de sécurité strictement intérieure", () => {
    const spec = toRenderSpec(FORMAT_PRESETS.A5, { safeMm: 5 });
    const safe = safeAreaRect(spec);
    expect(safe.x).toBeGreaterThan(0);
    expect(safe.x * 2 + safe.width).toBeLessThanOrEqual(spec.widthPx);
  });
});

describe("géométrie de base", () => {
  it("construit un rectangle depuis deux points quelconques", () => {
    expect(fromTwoPoints({ x: 40, y: 10 }, { x: 10, y: 50 })).toEqual({
      left: 10,
      top: 10,
      width: 30,
      height: 40,
    });
  });

  it("retourne null pour deux rectangles disjoints", () => {
    expect(intersection(rect(0, 0, 10, 10), rect(20, 20, 10, 10))).toBeNull();
    expect(intersection(rect(0, 0, 10, 10), rect(5, 5, 10, 10))).toEqual(rect(5, 5, 5, 5));
  });

  it("mesure une distance nulle entre deux rectangles qui se touchent", () => {
    expect(gapBetween(rect(0, 0, 10, 10), rect(10, 0, 10, 10))).toBe(0);
  });

  it("vérifie l'inclusion avec tolérance", () => {
    expect(containsRect(rect(0, 0, 100, 100), rect(-1, 10, 50, 50), 2)).toBe(true);
    expect(containsRect(rect(0, 0, 100, 100), rect(-5, 10, 50, 50), 2)).toBe(false);
  });
});

describe("rotation", () => {
  it("ne modifie pas la boîte d'un objet non pivoté", () => {
    const r = rect(10, 20, 100, 50);
    expect(rotatedBounds(r, 0)).toEqual(r);
    expect(rotatedBounds(r, 360)).toEqual(r);
  });

  it("échange largeur et hauteur à 90°", () => {
    const bounds = rotatedBounds(rect(0, 0, 100, 50), 90);
    expect(bounds.width).toBeCloseTo(50, 5);
    expect(bounds.height).toBeCloseTo(100, 5);
    // La rotation conserve le centre.
    expect(center(bounds)).toEqual(center(rect(0, 0, 100, 50)));
  });

  it("élargit la boîte à 45° selon la diagonale", () => {
    const bounds = rotatedBounds(rect(0, 0, 100, 100), 45);
    expect(bounds.width).toBeCloseTo(141.42, 1);
    expect(bounds.width).toBeCloseTo(bounds.height, 5);
  });
});

describe("normalisation", () => {
  const size = { width: 2480, height: 3508 };

  it("exprime un rectangle en fractions de page", () => {
    const n = toNormalized(rect(0, 0, 1240, 1754), size);
    expect(n.x).toBe(0);
    expect(n.width).toBeCloseTo(0.5, 3);
    expect(n.height).toBeCloseTo(0.5, 3);
  });

  it("fait l'aller-retour normalisé → absolu", () => {
    const original = rect(310, 420, 800, 600);
    const back = fromNormalized(toNormalized(original, size), size);
    expect(back.left).toBeCloseTo(original.left, 1);
    expect(back.width).toBeCloseTo(original.width, 1);
  });

  it("refuse une taille de canvas nulle", () => {
    expect(() => toNormalized(rect(0, 0, 10, 10), { width: 0, height: 100 })).toThrow(RangeError);
  });
});

describe("contraintes de page", () => {
  const page = { width: 1000, height: 1000 };

  it("ramène un objet sorti hors page", () => {
    const clamped = clampToPage(rect(-40, -20, 100, 100), page);
    expect(clamped.left).toBe(0);
    expect(clamped.top).toBe(0);
    expect(right(clamped)).toBe(100);
  });

  it("laisse déborder un fond perdu volontaire", () => {
    const bleeding = rect(-30, -30, 1060, 1060);
    expect(clampToPage(bleeding, page, true)).toEqual(bleeding);
  });

  it("ne déplace jamais un objet déjà dans les bornes", () => {
    const inside = rect(400, 300, 200, 200);
    expect(clampToPage(inside, page)).toBe(inside);
  });

  it("borne correctement un objet plus grand que la page", () => {
    const clamped = clampToPage(rect(-50, -50, 2000, 2000), page);
    expect(clamped.left).toBe(0);
    expect(clamped.top).toBe(0);
    expect(bottom(clamped)).toBe(2000);
  });
});
