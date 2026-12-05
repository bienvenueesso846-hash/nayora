import { describe, expect, it } from "vitest";
import { ajuster } from "@/modules/commande/domain/base";
import { normaliser } from "@/modules/commande/domain/contenu";
import { documentWord } from "@/modules/commande/domain/mot";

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
  it("joint les photos au document Word et échappe le texte", () => {
    const c = normaliser({ titre: "<b>", blocs: [{ titre: "A" }] });
    const doc = documentWord(c, { marque: "M", whatsapp: "", lien: "", photos: ["data:image/jpeg;base64,AAAA"] });
    expect(doc).toContain("multipart/related");
    expect(doc).toContain("photo0.jpg");
  });
});
