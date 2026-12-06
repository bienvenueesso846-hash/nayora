import { describe, expect, it } from "vitest";
import { ajuster } from "@/modules/commande/domain/base";
import { normaliser } from "@/modules/commande/domain/contenu";
import { documentDocx, dimensionsJpeg } from "@/modules/commande/domain/docx";
import { rendre } from "@/modules/commande/domain/rendu";

describe("design", () => {
  it("réduit le corps pour garder tout le texte", () => {
    const texte = "Boostez votre clientèle partout en Afrique et dans le monde entier";
    const r = ajuster(texte, 936, 3, 112, 52);
    expect(r.rangs.join(" ")).toBe(texte);
    expect(r.rangs.every((l) => l.length * r.taille * 0.56 <= 936)).toBe(true);
  });
  it("coupe entre deux mots en dernier recours", () => {
    const r = ajuster("mot ".repeat(200), 400, 2, 40, 30);
    expect(r.rangs).toHaveLength(2);
    expect(r.rangs[1]?.endsWith("…")).toBe(true);
  });
  it("produit une archive Word valide", () => {
    const c = normaliser({ titre: "<b>", blocs: [{ titre: "A" }] });
    const doc = documentDocx(c, { marque: "M", whatsapp: "22891547843", lien: "", photos: [] });
    expect([doc[0], doc[1]]).toEqual([0x50, 0x4b]);
    expect(new TextDecoder().decode(doc)).toContain("word/document.xml");
    expect(dimensionsJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 1, 0, 2, 0, 3, 1, 0x11, 0]))).toEqual({ l: 512, h: 256 });
  });
});

describe("unicité", () => {
  const c = normaliser({ titre: "Même texte", blocs: [{ titre: "A", points: ["x"] }] });
  const h = { format: "flyer", marque: "M", whatsapp: "", lien: "", photos: [] };

  it("deux graines donnent deux designs, une même graine le même", () => {
    expect(rendre({ ...c, graine: 7 }, h)).toBe(rendre({ ...c, graine: 7 }, h));
    expect(new Set(Array.from({ length: 40 }, (_, i) => rendre({ ...c, graine: i + 1 }, h))).size).toBe(40);
  });
});

describe("catalogue de modèles", () => {
  it("propose 50 modèles tous différents par type et distincts entre types", async () => {
    const { NB_MODELES, graineModele, styleDe, nomModele } = await import("@/modules/commande/domain/style");
    const types = ["flyer", "affiche", "publicite", "pageVente", "magazine", "carrousel", "document", "tableauVente", "brochure"];
    const signature = (f: string, n: number) => JSON.stringify(styleDe(graineModele(n), f));
    for (const f of types) {
      expect(new Set(Array.from({ length: NB_MODELES }, (_, n) => signature(f, n))).size).toBe(50);
      expect(new Set(Array.from({ length: NB_MODELES }, (_, n) => nomModele(n, f))).size).toBe(50);
    }
    expect(signature("flyer", 3)).not.toBe(signature("affiche", 3));
  });
});

describe("attribution automatique", () => {
  it("évite les modèles récents puis reprend le plus ancien", async () => {
    const { choisirModele, NB_MODELES } = await import("@/modules/commande/domain/style");
    const recents = Array.from({ length: 48 }, (_, n) => n);
    expect([48, 49]).toContain(choisirModele(recents, 12345));
    const tous = Array.from({ length: NB_MODELES }, (_, n) => n);
    expect(choisirModele(tous, 7)).toBe(49);
    expect(choisirModele([], 3)).toBe(3);
  });
});
