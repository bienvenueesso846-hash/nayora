import { describe, expect, it } from "vitest";
import { deflateRawSync } from "node:zlib";
import { ZipInvalide, lireZip } from "@/modules/modele/domain/zip";
import { classerFichier, nomTelechargement, pretAPublier, slugifier } from "@/modules/modele/domain/modele";

function crc32(b: Buffer): number {
  let c = ~0;
  for (const x of b) {
    c ^= x;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function fabriquerZip(fichiers: { nom: string; donnees: Buffer; deflate?: boolean }[]): Buffer {
  const locaux: Buffer[] = [];
  const centraux: Buffer[] = [];
  let pos = 0;
  for (const f of fichiers) {
    const nom = Buffer.from(f.nom);
    const comp = f.deflate ? deflateRawSync(f.donnees) : f.donnees;
    const l = Buffer.alloc(30);
    l.writeUInt32LE(0x04034b50, 0);
    l.writeUInt16LE(20, 4);
    l.writeUInt16LE(f.deflate ? 8 : 0, 8);
    l.writeUInt32LE(crc32(f.donnees), 14);
    l.writeUInt32LE(comp.length, 18);
    l.writeUInt32LE(f.donnees.length, 22);
    l.writeUInt16LE(nom.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(f.deflate ? 8 : 0, 10);
    c.writeUInt32LE(crc32(f.donnees), 16);
    c.writeUInt32LE(comp.length, 20);
    c.writeUInt32LE(f.donnees.length, 24);
    c.writeUInt16LE(nom.length, 28);
    c.writeUInt32LE(pos, 42);
    locaux.push(l, nom, comp);
    centraux.push(c, nom);
    pos += 30 + nom.length + comp.length;
  }
  const cd = Buffer.concat(centraux);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(fichiers.length, 8);
  fin.writeUInt16LE(fichiers.length, 10);
  fin.writeUInt32LE(cd.length, 12);
  fin.writeUInt32LE(pos, 16);
  return Buffer.concat([...locaux, cd, fin]);
}

describe("zip", () => {
  it("lit des entrées stockées et compressées", () => {
    const zip = fabriquerZip([
      { nom: "a.txt", donnees: Buffer.from("bonjour") },
      { nom: "dossier/b.txt", donnees: Buffer.from("salut ".repeat(200)), deflate: true },
    ]);
    const e = lireZip(zip);
    expect(e.length).toBe(2);
    expect(e[0]!.nom).toBe("a.txt");
    expect(e[0]!.donnees.toString()).toBe("bonjour");
    expect(e[1]!.donnees.toString()).toBe("salut ".repeat(200));
  });
  it("refuse un fichier qui n'est pas un zip", async () => {
    let raison = "";
    try { lireZip(Buffer.from("pas un zip du tout, vraiment pas")); } catch (e) { raison = (e as ZipInvalide).raison; }
    expect(raison).toBe("fin_introuvable");
  });
  it("refuse trop d'entrées et trop gros", () => {
    const zip = fabriquerZip([{ nom: "a", donnees: Buffer.from("xx") }, { nom: "b", donnees: Buffer.from("yy") }]);
    let r1 = "", r2 = "";
    try { lireZip(zip, { maxEntrees: 1, maxTotal: 100 }); } catch (e) { r1 = (e as ZipInvalide).raison; }
    try { lireZip(zip, { maxEntrees: 5, maxTotal: 3 }); } catch (e) { r2 = (e as ZipInvalide).raison; }
    expect(r1).toBe("trop_d_entrees");
    expect(r2).toBe("trop_gros");
  });
});

describe("classement des fichiers", () => {
  it("reconnaît demo, vierge, guide, aperçus", () => {
    expect(classerFichier("Demo.XLSX")?.role).toBe("demo");
    expect(classerFichier("pack/vierge.xlsx")?.role).toBe("vierge");
    expect(classerFichier("guide.pdf")?.role).toBe("guide");
    const a = classerFichier("apercu-02-Ventes-et-canaux.png");
    expect(a?.role).toBe("apercu");
    expect(a?.ordre).toBe(2);
    expect(a?.legende).toBe("Ventes et canaux");
  });
  it("ignore le reste", () => {
    expect(classerFichier("__MACOSX/demo.xlsx")).toBe(null);
    expect(classerFichier(".DS_Store")).toBe(null);
    expect(classerFichier("notes.txt")).toBe(null);
  });
});

describe("slug et publication", () => {
  it("slugifie sans accents", () => {
    expect(slugifier("Budget petite entreprise, pastel")).toBe("budget-petite-entreprise-pastel");
    expect(slugifier("!!!")).toBe("modele");
  });
  it("liste ce qui manque", () => {
    expect(pretAPublier({ demo: true, vierge: true, guide: true, apercus: 1 }).length).toBe(0);
    expect(pretAPublier({ demo: false, vierge: true, guide: false, apercus: 0 }).length).toBe(3);
  });
  it("nomme les téléchargements", () => {
    expect(nomTelechargement("Budget pastel", "vierge", "Chez Ama")).toBe("budget-pastel-chez-ama.xlsx");
    expect(nomTelechargement("Budget pastel", "demo")).toBe("budget-pastel-demo.xlsx");
  });
});
