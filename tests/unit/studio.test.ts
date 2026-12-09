import { describe, expect, it } from "vitest";
import { analyser, type Grille } from "@/modules/studio/domain/perception";
import { composer, formatPrix, type Brief, type Direction } from "@/modules/studio/domain/composition";
import { controler, corriger } from "@/modules/studio/domain/qualite";
import { empreinte, rendre } from "@/modules/studio/domain/document";

/** Image synthétique : fond uni sombre, produit clair et texturé au centre. Résultat connu d'avance. */
function grille(flou = false): Grille {
  const w = 64, h = 80, rgba: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dedans = x >= 18 && x < 46 && y >= 14 && y < 66;
      const t = flou ? 0 : ((x * 7 + y * 13) % 5) * 12;
      const v = dedans ? 190 + t / 2 : 30;
      rgba.push(v, dedans ? v - 40 + t : v, dedans ? 120 + t : v, 255);
    }
  return { w, h, iw: 640, ih: 800, rgba, sha: flou ? "sha-flou" : "sha-net" };
}
const brief: Brief = { marque: "Boutique Shop", produit: "Robes de fête", prix: { valeur: 1500, devise: "F" }, accroche: "Éclatez de beauté à chaque fête", etiquettes: ["Broderie florale", "Fente élégante"], contact: "+228 90 00 00 00", cta: "Commander sur WhatsApp" };
const DIRS: Direction[] = ["editorial", "commercial", "contemporain"];
const photos = (g: Grille) => ({ [g.sha]: "data:image/jpeg;base64,AAAA" });

describe("perception", () => {
  it("trouve le sujet au centre d'un fond uni", () => {
    const a = analyser(grille());
    expect(a.sujet.x0).toBeGreaterThan(0.1);
    expect(a.sujet.x1).toBeLessThan(0.9);
    expect(a.dims.l).toBe(640);
  });
  it("note une photo nette mieux qu'une photo floue", () => {
    expect(analyser(grille()).technique.nettete).toBeGreaterThan(analyser(grille(true)).technique.nettete);
  });
  it("est déterministe", () => {
    expect(JSON.stringify(analyser(grille()))).toBe(JSON.stringify(analyser(grille())));
  });
});

describe("composition : trois directions", () => {
  const g = grille(), a = analyser(g);
  const docs = DIRS.map((d) => composer(d, brief, a, g.sha, "in.jpg"));
  it("produit trois documents de même schéma et de directions distinctes", () => {
    expect(docs.map((d) => d.schema)).toEqual(["nayora.doc/1", "nayora.doc/1", "nayora.doc/1"]);
    expect(new Set(docs.map((d) => d.meta.direction.id)).size).toBe(3);
    expect(new Set(docs.map((d) => JSON.stringify(d.layers))).size).toBe(3);
  });
  it("justifie chaque direction", () => {
    for (const d of docs) expect(d.meta.direction.justification.length).toBeGreaterThan(1);
  });
  it("garde le prix du brief, formaté", () => {
    expect(formatPrix(brief.prix)).toBe("1 500 F");
    for (const d of docs) expect(JSON.stringify(d.layers)).toContain("1 500");
  });
  it("ne modifie jamais l'image source : seule une vue de recadrage existe", () => {
    for (const d of docs) expect(d.assets[g.sha]).toMatchObject({ w: 640, h: 800, sha: g.sha });
  });
});

describe("rendu déterministe", () => {
  const g = grille(), a = analyser(g);
  it("un même document donne une même empreinte", () => {
    for (const dir of DIRS) {
      const d = composer(dir, brief, a, g.sha, "in.jpg");
      expect(empreinte(rendre(d, photos(g)))).toBe(empreinte(rendre(JSON.parse(JSON.stringify(d)), photos(g))));
    }
  });
  it("change d'empreinte quand le contenu change", () => {
    const d = composer("commercial", brief, a, g.sha, "in.jpg");
    const e = composer("commercial", { ...brief, accroche: "Autre accroche" }, a, g.sha, "in.jpg");
    expect(empreinte(rendre(d, photos(g)))).not.toBe(empreinte(rendre(e, photos(g))));
  });
  it("échappe le texte pour éviter l'injection de balises", () => {
    const d = composer("editorial", { ...brief, accroche: "<script>alert(1)</script>" }, a, g.sha, "in.jpg");
    expect(rendre(d, photos(g))).not.toContain("<script>");
  });
});

describe("contrôle qualité", () => {
  const g = grille(), a = analyser(g);
  it("rend livrable un document sain, avec au plus 3 essais de correction", () => {
    for (const dir of DIRS) {
      const r = corriger(composer(dir, brief, a, g.sha, "in.jpg"), a, g, brief);
      expect(r.essais.length).toBeLessThanOrEqual(3);
      expect(r.final.filter((p) => p.gravite === "critique")).toHaveLength(0);
      expect(r.livrable).toBe(true);
    }
  });
  it("bloque un conflit entre le prix de la photo et celui du brief, sans rien modifier", () => {
    const b: Brief = { ...brief, photoTexte: ["1000f"] };
    for (const dir of DIRS) {
      const d = composer(dir, b, a, g.sha, "in.jpg");
      const r = corriger(d, a, g, b);
      expect(r.livrable).toBe(false);
      expect(r.final.some((p) => p.code === "PRIX_CONFLIT" && p.gravite === "critique")).toBe(true);
      expect(JSON.stringify(d.layers)).toContain("1 500");
    }
  });
  it("accepte quand le prix de la photo et celui du brief concordent", () => {
    const b: Brief = { ...brief, prix: { valeur: 1000, devise: "F" }, photoTexte: ["1000f"] };
    const d = composer("commercial", b, a, g.sha, "in.jpg");
    expect(controler(d, a, g, b).some((p) => p.code === "PRIX_CONFLIT")).toBe(false);
  });
});
