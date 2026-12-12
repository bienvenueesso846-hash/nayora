import { describe, expect, it } from "vitest";
import { analyser, type Grille } from "@/modules/studio/domain/perception";
import { cartePerception } from "@/modules/studio/domain/carte";
import { composer, type Brief, type Direction } from "@/modules/studio/domain/composition";
import { controler, corriger, MIN_TEXTE } from "@/modules/studio/domain/qualite";
import { rendre, type Doc } from "@/modules/studio/domain/document";
import { annuler, debut, deplacer, pousser, redimensionner, retablir, retoucher, supprimer, trouver } from "@/modules/studio/domain/edition";

/** Fond hétérogène (bandes de bois) avec deux « produits » nets : l'ancienne carte ne voyait aucun objet. */
function grille(): Grille {
  const w = 96, h = 120, rgba: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const bois = x % 8 < 4 ? [120, 80, 40] : [160, 110, 60];
      const a = x >= 14 && x < 40 && y >= 30 && y < 100, b = x >= 56 && x < 84 && y >= 24 && y < 104;
      const px = a ? [220, 20, 40] : b ? [20, 20, 30] : bois;
      rgba.push(px[0]!, px[1]!, px[2]!, 255);
    }
  return { w, h, iw: 960, ih: 1200, rgba, sha: "sha-audit" };
}
const brief: Brief = { marque: "Boutique Shop", produit: "Robes", prix: { valeur: 1500, devise: "F" }, accroche: "Éclatez de beauté à chaque fête", etiquettes: ["Broderie florale", "Fente élégante", "Plusieurs coloris"], contact: "+228 90 00 00 00", cta: "Commander sur WhatsApp" };
const DIRS: Direction[] = ["editorial", "commercial", "contemporain"];
const tous = (d: Doc) => d.layers.flatMap((l) => l.objects);
const idDe = (d: Doc, role: string, n = 0) => tous(d).filter((o) => o.role === role)[n]!.id;

describe("carte de perception", () => {
  it("repère les objets sur un fond hétérogène et annonce qu'il ne s'agit pas d'une segmentation", () => {
    const g = grille(), c = cartePerception(g.rgba, g.w, g.h);
    expect(c.objets.length).toBeGreaterThanOrEqual(2);
    expect(c.methode).toContain("pas de segmentation");
    expect(c.fiable).toBe(true);
  });
  it("ne prend pas un décor couvrant l'image pour de la peau", () => {
    const w = 64, h = 64, rgba: number[] = [];
    for (let i = 0; i < w * h; i++) rgba.push(200, 140, 110, 255);
    expect(cartePerception(rgba, w, h).peau.length).toBe(0);
  });
});

describe("audit visuel : défauts corrigés", () => {
  const g = grille(), a = analyser(g);
  for (const dir of DIRS) {
    const doc = composer(dir, brief, a, g.sha, "in.jpg");
    it(`${dir} : aucun mot fantôme, aucun trait qui traverse un texte, aucun texte sur le produit`, () => {
      expect(tous(doc).some((o) => o.role === "ghost")).toBe(false);
      const codes = corriger(structuredClone(doc), a, g, brief).final.filter((p) => p.gravite !== "avertissement" && p.gravite !== "info").map((p) => p.code);
      expect(codes).toEqual([]);
    });
    it(`${dir} : texte jamais sous ${MIN_TEXTE} px`, () => {
      for (const o of tous(doc)) if (o.kind === "text") expect(o.font.size).toBeGreaterThanOrEqual(MIN_TEXTE);
    });
  }
  it("les trois directions sont réellement différentes", () => {
    const sig = (d: Doc) => new Set(tous(d).map((o) => (o.kind === "line" ? [o.role, Math.round(o.x1 / 108)] : [o.role, Math.round(o.box.x / 108), Math.round(o.box.y / 135), Math.round(o.box.w / 108)]).join(":")));
    const s = DIRS.map((d) => sig(composer(d, brief, a, g.sha, "in.jpg")));
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
      const inter = [...s[i]!].filter((x) => s[j]!.has(x)).length, union = new Set([...s[i]!, ...s[j]!]).size;
      expect(1 - inter / union).toBeGreaterThan(0.7);
    }
  });
  it("le contrôle détecte un texte posé sur le produit et un mot fantôme ajouté", () => {
    const doc = composer("commercial", brief, a, g.sha, "in.jpg");
    const titre = trouver(doc, idDe(doc, "title"))!;
    if (titre.kind !== "text") throw new Error("titre attendu");
    titre.box = { ...titre.box, x: 250, y: 400 };
    expect(controler(doc, a, g, brief).some((p) => p.code === "SUJET_MASQUE")).toBe(true);
    doc.layers[0]!.objects.push({ id: "fantome", kind: "text", role: "ghost", box: { x: 0, y: 0, w: 900, h: 200 }, lines: ["NOUVEAU"], font: { family: "Anton", size: 200, weight: 400, fill: "#fff" }, lineHeight: 1 });
    expect(controler(doc, a, g, brief).some((p) => p.code === "FANTOME")).toBe(true);
  });
});

describe("prix : jamais modifié en silence", () => {
  const g = grille(), a = analyser(g);
  it("un prix lu sur la photo différent du prix saisi bloque (PRIX_CONFLIT)", () => {
    const doc = composer("commercial", brief, a, g.sha, "in.jpg");
    expect(controler(doc, a, g, { ...brief, photoTexte: ["1000 F"] }).some((p) => p.code === "PRIX_CONFLIT")).toBe(true);
    expect(controler(doc, a, g, { ...brief, photoTexte: ["1500 F"] }).some((p) => p.code === "PRIX_CONFLIT")).toBe(false);
  });
  it("modifier le texte du prix à la main bloque (PRIX_INEXACT)", () => {
    const doc = composer("editorial", brief, a, g.sha, "in.jpg");
    const prix = retoucher(doc, idDe(doc, "price"), { lignes: ["dès 999 F"] });
    expect(controler(prix, a, g, brief).some((p) => p.code === "PRIX_INEXACT")).toBe(true);
  });
});

describe("édition du document (tous types d'objets)", () => {
  const g = grille(), a = analyser(g), doc = composer("contemporain", brief, a, g.sha, "in.jpg");
  it("ne modifie jamais le document d'entrée", () => {
    const avant = JSON.stringify(doc);
    deplacer(doc, "hero", 10, 10); retoucher(doc, idDe(doc, "title"), { lignes: ["x"] });
    expect(JSON.stringify(doc)).toBe(avant);
  });
  it("déplace une photo, un texte et un trait", () => {
    const h0 = trouver(doc, "hero")!, h1 = trouver(deplacer(doc, "hero", 15, -5), "hero")!;
    if (h0.kind !== "image" || h1.kind !== "image") throw new Error();
    expect(h1.box.x - h0.box.x).toBe(15);
    expect(h1.box.y - h0.box.y).toBe(-5);
    const l0 = trouver(doc, idDe(doc, "leader"))!, l1 = trouver(deplacer(doc, idDe(doc, "leader"), 7, 3), idDe(doc, "leader"))!;
    if (l0.kind !== "line" || l1.kind !== "line") throw new Error();
    expect(l1.x1 - l0.x1).toBeCloseTo(7, 1);
    expect(l1.y2 - l0.y2).toBeCloseTo(3, 1);
  });
  it("redimensionne une photo sans jamais la déformer", () => {
    const h0 = trouver(doc, "hero")!;
    if (h0.kind !== "image") throw new Error();
    const h1 = trouver(redimensionner(doc, "hero", "se", h0.box.x + 300, h0.box.y + 900), "hero")!;
    if (h1.kind !== "image") throw new Error();
    expect(h1.box.w / h1.box.h).toBeCloseTo(h0.box.w / h0.box.h, 1);
  });
  it("refuse de supprimer le prix ou la photo, accepte un atout", () => {
    expect(supprimer(doc, idDe(doc, "price"))).toBe(doc);
    expect(supprimer(doc, "hero")).toBe(doc);
    expect(trouver(supprimer(doc, idDe(doc, "label", 1)), idDe(doc, "label", 1))).toBeUndefined();
  });
  it("respecte les objets verrouillés", () => {
    const v = structuredClone(doc);
    trouver(v, idDe(v, "title"))!.locked = true;
    expect(deplacer(v, idDe(v, "title"), 50, 50)).toBe(v);
  });
  it("annuler / rétablir restituent exactement les documents", () => {
    let h = debut(doc);
    const d1 = retoucher(h.present, idDe(doc, "title"), { lignes: ["Un"] }); h = pousser(h, d1);
    const d2 = retoucher(h.present, idDe(doc, "title"), { lignes: ["Deux"] }); h = pousser(h, d2);
    h = annuler(h); expect(h.present).toBe(d1);
    h = annuler(h); expect(h.present).toBe(doc);
    h = retablir(h); h = retablir(h); expect(h.present).toBe(d2);
  });
  it("le document retouché se rend toujours en SVG", () => {
    const d = retoucher(doc, idDe(doc, "title"), { lignes: ["Ligne <1> & 2"] });
    expect(rendre(d, { [g.sha]: "data:," })).toContain("LIGNE &lt;1&gt; &amp; 2");
  });
});
