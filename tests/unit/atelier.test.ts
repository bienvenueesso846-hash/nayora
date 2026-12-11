import { describe, expect, it } from "vitest";
import { empreinteGrille, produire } from "@/modules/studio/application/produire";
import { empreinte } from "@/modules/studio/domain/document";
import type { Brief } from "@/modules/studio/domain/composition";

function grille() {
  const w = 64, h = 80, rgba: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dedans = x >= 18 && x < 46 && y >= 14 && y < 66;
      const t = ((x * 7 + y * 13) % 5) * 12;
      const v = dedans ? 190 + t / 2 : 30;
      rgba.push(v, dedans ? v - 40 + t : v, dedans ? 120 + t : v, 255);
    }
  return { w, h, iw: 1200, ih: 1500, rgba, sha: empreinteGrille(rgba) };
}
const brief: Brief = { marque: "Boutique Shop", produit: "Robes de fête", prix: { valeur: 1500, devise: "F" }, accroche: "Éclatez de beauté à chaque fête", etiquettes: ["Broderie florale", "Fente élégante"], contact: "+228 90 00 00 00", cta: "Commander sur WhatsApp" };
const PHOTO = "data:image/jpeg;base64,AAAA";

describe("atelier : production des trois propositions", () => {
  const g = grille();
  const p = produire(g, PHOTO, brief, 0);
  it("produit trois propositions distinctes, avec SVG et document", () => {
    expect(p.propositions).toHaveLength(3);
    expect(new Set(p.propositions.map((x) => x.svg)).size).toBe(3);
    for (const x of p.propositions) {
      expect(x.svg.startsWith("<svg")).toBe(true);
      expect(x.doc.schema).toBe("nayora.doc/1");
      expect(x.justification.length).toBeGreaterThan(1);
    }
  });
  it("garde le prix exact du brief dans chaque rendu", () => {
    for (const x of p.propositions) expect(x.svg).toContain("1 500");
  });
  it("est déterministe : mêmes entrées, mêmes rendus", () => {
    const q = produire(g, PHOTO, brief, 0);
    expect(q.propositions.map((x) => empreinte(x.svg))).toEqual(p.propositions.map((x) => empreinte(x.svg)));
  });
  it("une autre graine change les détails sans changer la direction", () => {
    const q = produire(g, PHOTO, brief, 1);
    expect(q.propositions.map((x) => x.direction)).toEqual(p.propositions.map((x) => x.direction));
  });
  it("l'empreinte de grille est stable et dépend du contenu", () => {
    expect(empreinteGrille(g.rgba)).toBe(empreinteGrille([...g.rgba]));
    expect(empreinteGrille(g.rgba)).not.toBe(empreinteGrille(g.rgba.map((v) => 255 - v)));
  });
  it("neutralise le HTML dans les textes du client", () => {
    const q = produire(g, PHOTO, { ...brief, accroche: "<img src=x onerror=alert(1)>" }, 0);
    for (const x of q.propositions) expect(x.svg).not.toContain("<img");
  });
});
