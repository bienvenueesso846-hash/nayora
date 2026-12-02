import { describe, expect, it } from "vitest";
import { rect } from "@/modules/editor/domain/geometry";
import {
  computeSnap,
  distributeEvenly,
  snapToGrid,
  type SnapTarget,
} from "@/modules/editor/domain/snapping";

const target = (id: string, left: number, top: number, width = 100, height = 100): SnapTarget => ({
  id,
  rect: rect(left, top, width, height),
});

describe("magnétisme sur les bords", () => {
  it("colle le bord gauche à 2 px du voisin", () => {
    const result = computeSnap(rect(98, 400, 60, 60), [target("a", 100, 400)], { threshold: 8 });
    expect(result.dx).toBeCloseTo(2, 6);
    expect(result.dy).toBe(0);
  });

  it("ne colle pas au-delà du seuil", () => {
    // Bords à 60 / 90 / 120 : le plus proche de 100 est à 10 px > seuil.
    const result = computeSnap(rect(60, 400, 60, 60), [target("a", 100, 700)], { threshold: 8 });
    expect(result.dx).toBe(0);
    expect(result.guides).toHaveLength(0);
  });

  it("aligne les bords droits", () => {
    // Objet 60 de large à left 143 → right 203, cible right 200.
    const result = computeSnap(rect(143, 500, 60, 60), [target("a", 100, 500)], { threshold: 8 });
    expect(result.dx).toBeCloseTo(-3, 6);
  });

  it("aligne sur le centre quand aucun bord n'est dans le seuil", () => {
    // Centre déplacé = 152, centre cible = 150 → delta -2.
    // Bords à 122 et 182 : aucun n'est à moins de 8 px d'un candidat.
    const result = computeSnap(rect(122, 0, 60, 60), [target("a", 100, 300, 100, 100)], {
      threshold: 8,
    });
    expect(result.dx).toBeCloseTo(-2, 6);
    expect(result.guides.some((g) => g.kind === "center")).toBe(true);
  });
});

describe("guides", () => {
  it("émet un guide vertical à la position d'alignement", () => {
    const result = computeSnap(rect(98, 400, 60, 60), [target("a", 100, 420)], { threshold: 8 });
    const vertical = result.guides.filter((g) => g.orientation === "vertical");
    expect(vertical.length).toBeGreaterThan(0);
    expect(vertical[0]?.position).toBeCloseTo(100, 6);
  });

  it("étend le guide pour couvrir les deux objets", () => {
    const result = computeSnap(rect(98, 400, 60, 60), [target("a", 100, 420)], { threshold: 8 });
    const guide = result.guides.find((g) => g.orientation === "vertical");
    expect(guide?.start).toBeCloseTo(400, 6);
    expect(guide?.end).toBeCloseTo(520, 6);
  });

  it("émet un guide de page quand on colle au bord de la page", () => {
    const result = computeSnap(rect(3, 300, 60, 60), [], {
      threshold: 8,
      pageSize: { width: 1000, height: 1000 },
    });
    expect(result.dx).toBeCloseTo(-3, 6);
    const pageGuide = result.guides.find((g) => g.kind === "page");
    expect(pageGuide?.position).toBe(0);
  });

  it("ne duplique pas deux guides à la même position", () => {
    const result = computeSnap(rect(98, 300, 100, 100), [target("a", 100, 300, 100, 100)], {
      threshold: 8,
    });
    const positions = result.guides.map((g) => `${g.orientation}:${g.position.toFixed(2)}`);
    expect(new Set(positions).size).toBe(positions.length);
  });
});

describe("priorité bord / centre", () => {
  it("ignore le centre de page quand on le désactive", () => {
    // Objet centré sur la page mais décalé de 6 px : sans candidat de page,
    // aucun guide ne doit être émis.
    const result = computeSnap(rect(497, 40, 20, 20), [], {
      threshold: 8,
      pageSize: { width: 1000, height: 1000 },
      includePageCenter: false,
    });
    expect(result.dx).toBe(0);
    expect(result.guides).toHaveLength(0);
  });

  it("colle au centre de page quand il est activé", () => {
    const result = computeSnap(rect(497, 40, 20, 20), [], {
      threshold: 8,
      pageSize: { width: 1000, height: 1000 },
    });
    // L'objet est à moins de 8 px du centre de page : un guide doit apparaître.
    expect(Math.abs(result.dx)).toBeLessThanOrEqual(8);
    expect(result.guides.some((g) => g.kind === "page")).toBe(true);
  });
});

describe("grille et distribution", () => {
  it("arrondit à la grille la plus proche", () => {
    expect(snapToGrid(37, 8)).toBe(40);
    expect(snapToGrid(35, 8)).toBe(32);
    expect(snapToGrid(10, 0)).toBe(10);
  });

  it("répartit trois blocs à intervalles égaux", () => {
    const offsets = distributeEvenly(
      [rect(0, 0, 100, 50), rect(150, 0, 100, 50), rect(400, 0, 100, 50)],
      "x",
    );
    // Conteneur 0 → 500, 300 de contenu, 2 gouttières de 100.
    // Positions finales : 0, 200, 400.
    expect(offsets[0]).toBeCloseTo(0, 6);
    expect(offsets[1]).toBeCloseTo(50, 6); // 150 → 200
    expect(offsets[2]).toBeCloseTo(0, 6); // 400 → 400
  });

  it("ne répartit rien en dessous de trois éléments", () => {
    expect(distributeEvenly([rect(0, 0, 10, 10)], "x")).toEqual([]);
  });
});
