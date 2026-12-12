import { describe, expect, it } from "vitest";
import { marquerPhoto, lirePhoto, sansMarque } from "@/modules/commande/domain/cadrage";
import { afficheStudio, encoderGrille, formaterContact, lireGrille, trouverPrix } from "@/modules/studio/application/affiche";
import { rendre } from "@/modules/commande/domain/rendu";
import type { Contenu } from "@/modules/commande/domain/contenu";

/** Photo synthétique portrait : fond bois, un produit clair au centre. */
function pixels(w = 72, h = 96): number[] {
  const o: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dedans = x >= 14 && x < 58 && y >= 30 && y < 84;
    const t = ((x * 7 + y * 13) % 5) * 10;
    o.push(...(dedans ? [235 - t, 235 - t, 230, 255] : [120 + t, 85 + t / 2, 50, 255]));
  }
  return o;
}
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACv/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==";
const px = pixels();
const photo = (avecGrille: boolean) => marquerPhoto(JPEG, 750, 1000, { x0: 0.19, y0: 0.31, x1: 0.81, y1: 0.88 }, avecGrille ? encoderGrille(px, 72, 96) : undefined);
const contenu: Contenu = { titre: "Chaussures chic pour vos fêtes", accroche: "Dès 3500 F", appel: "Voir la collection", graine: 7, blocs: [{ titre: "Vente", texte: "", points: ["Chaussures femmes dès 3500 F", "Vente en gros et au détail", "Livraison partout"], graphe: null, tableau: [] }] };

describe("transport de la grille dans l'URL de la photo", () => {
  it("fait l'aller-retour sans perte et garde les repères de cadrage existants", () => {
    const u = photo(true), g = lireGrille(u)!;
    expect(g.w).toBe(72); expect(g.h).toBe(96); expect(g.iw).toBe(750);
    expect(g.rgba.slice(0, 8)).toEqual(px.slice(0, 8));
    expect(lirePhoto(u)?.sujet.x0).toBeCloseTo(0.19, 2);
    expect(sansMarque(u)).toBe(JPEG);
  });
  it("sans grille : l'ancien rendu reste utilisé", () => {
    expect(lireGrille(photo(false))).toBeNull();
    expect(afficheStudio({ contenu, marque: "BOUTIQUESHOP", whatsapp: "22890000000", photo: photo(false), graine: 1 })).toBeNull();
  });
});

describe("contenu du client", () => {
  it("formate le contact sans jamais l'inventer", () => {
    expect(formaterContact("22890000000")).toBe("+228 90 00 00 00");
    expect(formaterContact("0612345")).toBe("0612345");
    expect(formaterContact("")).toBe("");
  });
  it("lit le prix écrit par le client, sinon aucun", () => {
    expect(trouverPrix(["dès 3500 F"])).toBe(3500);
    expect(trouverPrix(["12 000 FCFA"])).toBe(12000);
    expect(trouverPrix(["Livraison partout"])).toBeNull();
  });
});

describe("affiche dessinée par le moteur Studio", () => {
  it("produit un SVG 1080×1350 avec le prix une seule fois et le contact formaté", () => {
    const r = afficheStudio({ contenu, marque: "BOUTIQUESHOP", whatsapp: "22890000000", photo: photo(true), graine: 1 });
    expect(r).not.toBeNull();
    expect(r!.svg).toContain("+228 90 00 00 00");
    expect(r!.svg).not.toContain("22890000000");
    expect(r!.svg.match(/3 500 F/g)?.length).toBe(1);
  });
  it("jamais de fond flou ajouté", () => {
    for (let g = 0; g < 3; g++) expect(afficheStudio({ contenu, marque: "B", whatsapp: "22890000000", photo: photo(true), graine: g })!.svg).not.toContain(`filter="url(#flou)"`);
  });
  it("sans prix dans les textes, repli sur l'ancien rendu (aucun prix inventé)", () => {
    const sans: Contenu = { ...contenu, titre: "Belles chaussures", accroche: "Pour vos fêtes", blocs: [{ titre: "Vente", texte: "", points: ["Livraison partout"], graphe: null, tableau: [] }] };
    expect(afficheStudio({ contenu: sans, marque: "B", whatsapp: "", photo: photo(true), graine: 1 })).toBeNull();
  });
  it("rendre() utilise le moteur pour une affiche avec grille, l'ancien rendu sinon, et le carrousel reste inchangé", () => {
    const h = { format: "affiche", marque: "BOUTIQUESHOP", whatsapp: "22890000000", lien: "", photos: [photo(true)] };
    expect(rendre(contenu, h)).toContain("family=Anton");
    expect(rendre(contenu, { ...h, photos: [photo(false)] })).not.toContain("family=Anton");
    expect(rendre(contenu, { ...h, format: "carrousel" })).not.toContain("family=Anton");
  });
});
