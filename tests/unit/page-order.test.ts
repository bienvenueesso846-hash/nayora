import { describe, expect, it } from "vitest";
import {
  isSpreadPair,
  moveWithin,
  normalizePositions,
  planReorder,
  slotWeight,
} from "@/modules/editor/domain/page-order";

const pages = [
  { id: "p0", position: 0 },
  { id: "p1", position: 1 },
  { id: "p2", position: 2 },
  { id: "p3", position: 3 },
];

describe("moveWithin", () => {
  it("déplace un élément vers l'avant", () => {
    expect(moveWithin(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
  });

  it("déplace un élément vers l'arrière", () => {
    expect(moveWithin(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
  });

  it("ne mute pas le tableau d'origine", () => {
    const original = ["a", "b", "c"];
    moveWithin(original, 0, 2);
    expect(original).toEqual(["a", "b", "c"]);
  });

  it("ignore un index de départ invalide", () => {
    expect(moveWithin(["a", "b"], 9, 0)).toEqual(["a", "b"]);
  });

  it("borne l'index d'arrivée", () => {
    expect(moveWithin(["a", "b", "c"], 0, 99)).toEqual(["b", "c", "a"]);
  });
});

describe("planReorder", () => {
  it("réindexe toute la plage après un déplacement", () => {
    const plan = planReorder(pages, "p0", 2);
    expect(plan).toEqual([
      { id: "p1", position: 0 },
      { id: "p2", position: 1 },
      { id: "p0", position: 2 },
    ]);
  });

  it("ne retourne que les pages qui changent réellement de position", () => {
    const plan = planReorder(pages, "p3", 3);
    expect(plan).toEqual([]);
  });

  it("retourne un plan vide pour un identifiant inconnu", () => {
    expect(planReorder(pages, "ghost", 1)).toEqual([]);
  });

  it("produit toujours des positions uniques et continues", () => {
    const plan = planReorder(pages, "p1", 3);
    const finalPositions = pages
      .map((page) => {
        const moved = plan.find((change) => change.id === page.id);
        return moved ? moved.position : page.position;
      })
      .sort((a, b) => a - b);
    expect(finalPositions).toEqual([0, 1, 2, 3]);
  });

  it("ignore les positions de départ déjà incohérentes", () => {
    const messy = [
      { id: "a", position: 5 },
      { id: "b", position: 2 },
      { id: "c", position: 9 },
    ];
    const plan = planReorder(messy, "a", 0);
    // Ordre logique préalable : b(2), a(5), c(9) → a ramené en tête → a, b, c.
    expect(plan).toEqual([
      { id: "a", position: 0 },
      { id: "b", position: 1 },
      { id: "c", position: 2 },
    ]);
  });
});

describe("normalizePositions", () => {
  it("comble les trous de numérotation", () => {
    const plan = normalizePositions([
      { id: "a", position: 3 },
      { id: "b", position: 7 },
    ]);
    expect(plan).toEqual([
      { id: "a", position: 0 },
      { id: "b", position: 1 },
    ]);
  });

  it("ne renvoie rien si tout est déjà propre", () => {
    expect(normalizePositions(pages)).toEqual([]);
  });
});

describe("pliage du cahier", () => {
  it("ne considère jamais la couverture comme une double page", () => {
    expect(isSpreadPair({ position: 0, role: "COVER" }, { position: 1, role: "CONTENT" })).toBe(
      false,
    );
  });

  it("apparie deux pages de contenu consécutives", () => {
    expect(isSpreadPair({ position: 1, role: "CONTENT" }, { position: 2, role: "CONTENT" })).toBe(
      true,
    );
  });

  it("n'apparie jamais une page SPREAD avec sa voisine", () => {
    expect(isSpreadPair({ position: 3, role: "SPREAD" }, { position: 4, role: "CONTENT" })).toBe(
      false,
    );
  });

  it("ne fabrique pas de paire pour la dernière page", () => {
    expect(isSpreadPair({ position: 7, role: "CONTENT" }, undefined)).toBe(false);
  });

  it("compte deux emplacements pour une page double", () => {
    expect(slotWeight({ role: "SPREAD" })).toBe(2);
    expect(slotWeight({ role: "CONTENT" })).toBe(1);
  });
});
