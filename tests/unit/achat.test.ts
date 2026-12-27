import { describe, expect, it } from "vitest";
import { SchemaAchat, composerLivraison, decisionAchat, nettoyerNom, personnaliserXlsx } from "@/modules/modele/domain/achat";
import { ecrireZip, lireZip } from "@/modules/modele/domain/zip";

const classeur = (ref: string) =>
  ecrireZip([
    { nom: "xl/workbook.xml", donnees: Buffer.from(`<workbook xmlns:r="x"><sheets><sheet name="Tableau de bord" sheetId="1" r:id="rId1"/><sheet name="Paramètres" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="Entreprise">${ref}</definedName></definedNames></workbook>`) },
    { nom: "xl/_rels/workbook.xml.rels", donnees: Buffer.from('<Relationships><Relationship Id="rId1" Type="t" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="t" Target="worksheets/sheet2.xml"/></Relationships>') },
    { nom: "xl/worksheets/sheet1.xml", donnees: Buffer.from('<worksheet><sheetData><row r="6"><c r="B6" t="s"><v>0</v></c></row></sheetData></worksheet>') },
    { nom: "xl/worksheets/sheet2.xml", donnees: Buffer.from('<worksheet><sheetData><row r="6"><c r="A6" s="1" t="s"><v>1</v></c><c r="B6" s="12" t="s"><v>15</v></c></row></sheetData></worksheet>') },
  ]);
const feuille = (z: Buffer, n: string) => lireZip(z).find((e) => e.nom === n)?.donnees.toString("utf8") ?? "";

describe("ZIP écrit puis relu", () => {
  it("conserve noms (accents) et contenus", () => {
    const e = [{ nom: "démo.xlsx", donnees: Buffer.from("a".repeat(5000)) }, { nom: "vide.txt", donnees: Buffer.alloc(0) }, { nom: "b.bin", donnees: Buffer.from([0, 1, 2, 255]) }];
    const r = lireZip(ecrireZip(e));
    expect(r.map((x) => x.nom)).toEqual(["démo.xlsx", "vide.txt", "b.bin"]);
    expect(r[0]?.donnees.equals(e[0]!.donnees)).toBe(true);
    expect(r[2]?.donnees.equals(e[2]!.donnees)).toBe(true);
  });
});

describe("nom du commerce", () => {
  it("nettoie les espaces et caractères de contrôle", () => {
    expect(nettoyerNom("  Salon \n  Belle\tÉtoile ")).toBe("Salon Belle Étoile");
    expect(SchemaAchat.safeParse({ nomSalon: "A" }).success).toBe(false);
    expect(SchemaAchat.safeParse({ nomSalon: "x".repeat(61) }).success).toBe(false);
    expect(SchemaAchat.parse({ nomSalon: "  Chez Ama  " }).nomSalon).toBe("Chez Ama");
  });
});

describe("personnaliserXlsx", () => {
  it("écrit le nom dans la cellule désignée, protégé contre le XML", () => {
    const r = personnaliserXlsx(classeur("'Paramètres'!$B$6"), "Salon <Ama> & Fils");
    const x = feuille(r, "xl/worksheets/sheet2.xml");
    expect(x).toContain('<c r="B6" s="12" t="inlineStr"><is><t xml:space="preserve">Salon &lt;Ama&gt; &amp; Fils</t></is></c>');
    expect(x).toContain('<c r="A6" s="1" t="s"><v>1</v></c>');
    expect(feuille(r, "xl/worksheets/sheet1.xml")).toContain('<v>0</v>');
  });
  it("gère les apostrophes encodées", () => {
    const r = personnaliserXlsx(classeur("&apos;Paramètres&apos;!$B$6"), "Chez Ama");
    expect(feuille(r, "xl/worksheets/sheet2.xml")).toContain("Chez Ama");
  });
  it("laisse le fichier intact si la cellule est introuvable ou si le fichier est illisible", () => {
    const a = classeur("'Paramètres'!$Z$99");
    expect(personnaliserXlsx(a, "X").equals(a)).toBe(true);
    const b = Buffer.from("pas un zip");
    expect(personnaliserXlsx(b, "X")).toBe(b);
  });
});

describe("livraison", () => {
  it("ZIP avec vierge personnalisé, démo et guide", () => {
    const l = composerLivraison("Coiffure et beauté", "Salon Belle Étoile", { demo: classeur("'Paramètres'!$B$6"), vierge: classeur("'Paramètres'!$B$6"), guide: Buffer.from("%PDF") });
    expect(l.nom).toBe("nayora-coiffure-et-beaute.zip");
    const noms = lireZip(l.donnees).map((e) => e.nom);
    expect(noms).toEqual(["coiffure-et-beaute-salon-belle-etoile.xlsx", "coiffure-et-beaute-demo.xlsx", "coiffure-et-beaute-guide.pdf"]);
    const vierge = lireZip(l.donnees)[0]!.donnees;
    expect(feuille(vierge, "xl/worksheets/sheet2.xml")).toContain("Salon Belle Étoile");
    expect(feuille(lireZip(l.donnees)[1]!.donnees, "xl/worksheets/sheet2.xml")).not.toContain("Belle");
  });
});

describe("décision de paiement", () => {
  it("ne marque payé que si FedaPay approuve ET que le montant couvre le prix", () => {
    expect(decisionAchat("a_payer", 5000, { status: "approved", amount: 5000 })).toBe("marquer_paye");
    expect(decisionAchat("a_payer", 5000, { status: "approved", amount: 1000 })).toBe("attente");
    expect(decisionAchat("a_payer", 5000, { status: "pending", amount: 5000 })).toBe("attente");
    expect(decisionAchat("a_payer", 5000, { status: "declined", amount: 5000 })).toBe("refusee");
    expect(decisionAchat("paye", 5000, { status: "approved", amount: 5000 })).toBe("deja_paye");
  });
});
