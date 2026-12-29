import { z } from "zod";
import { ecrireZip, lireZip, type EntreeZip } from "./zip";
import { slugifier } from "./modele";

export type StatutAchat = "a_payer" | "paye";

/** Nom du salon / de la boutique tel qu'il sera écrit dans le fichier du client. */
export function nettoyerNom(brut: string): string {
  // Caractères de contrôle et séparateurs de lignes retirés ; espaces réduits.
  return brut.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim();
}

export const SchemaAchat = z.object({
  nomSalon: z
    .string()
    .transform(nettoyerNom)
    .pipe(z.string().min(2, "Écris le nom de ton commerce (2 lettres au moins).").max(60, "Nom trop long (60 caractères au plus).")),
});

export type DecisionAchat = "marquer_paye" | "deja_paye" | "refusee" | "attente";
const REFUS = new Set(["declined", "canceled", "cancelled", "expired", "failed"]);

/** Que faire d'une transaction relue chez FedaPay ? Le montant doit couvrir le prix enregistré ; une confirmation rejouée ne change rien. */
export function decisionAchat(statut: StatutAchat, prixFcfa: number, tx: { status: string; amount: number }): DecisionAchat {
  if (statut === "paye") return "deja_paye";
  if (tx.status === "approved" && tx.amount >= prixFcfa) return "marquer_paye";
  return REFUS.has(tx.status) ? "refusee" : "attente";
}

const decoder = (s: string) => s.replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const encoder = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Écrit le nom du commerce dans la cellule désignée par le nom défini « Entreprise » du classeur.
 * Toute anomalie (nom absent, cellule calculée…) laisse le fichier intact : la livraison ne doit jamais échouer pour ça.
 */
export function personnaliserXlsx(xlsx: Buffer, nom: string): Buffer {
  try {
    const entrees = lireZip(xlsx);
    const lire = (n: string) => entrees.find((e) => e.nom === n)?.donnees.toString("utf8");
    const classeur = lire("xl/workbook.xml");
    const rels = lire("xl/_rels/workbook.xml.rels");
    if (!classeur || !rels) return xlsx;
    const dn = /<definedName\b[^>]*\bname="Entreprise"[^>]*>([^<]*)<\/definedName>/.exec(classeur);
    const cible = dn?.[1] ? decoder(dn[1]).match(/^'?(.+?)'?!\$?([A-Z]{1,3})\$?(\d{1,6})$/) : null;
    if (!cible) return xlsx;
    const [, feuille, colonne, ligne] = cible;
    const balises = classeur.match(/<sheet\b[^>]*\/>/g) ?? [];
    const balise = balises.find((b) => decoder(/\bname="([^"]*)"/.exec(b)?.[1] ?? "") === feuille);
    const rid = balise ? /\br:id="([^"]*)"/.exec(balise)?.[1] : undefined;
    if (!rid) return xlsx;
    const rel = (rels.match(/<Relationship\b[^>]*\/>/g) ?? []).find((r) => new RegExp(`\\bId="${rid}"`).test(r));
    const cheminRel = rel ? /\bTarget="([^"]*)"/.exec(rel)?.[1] : undefined;
    if (!cheminRel) return xlsx;
    const chemin = cheminRel.startsWith("/") ? cheminRel.slice(1) : `xl/${cheminRel}`;
    const xml = lire(chemin);
    if (!xml) return xlsx;
    const ref = `${colonne}${ligne}`;
    const cellule = new RegExp(`<c r="${ref}"([^>]*?)(/>|>([\\s\\S]*?)</c>)`).exec(xml);
    if (!cellule || /<f[\s>]/.test(cellule[3] ?? "")) return xlsx;
    const attrs = (cellule[1] ?? "").replace(/\s+t="[^"]*"/, "");
    const neuve = `<c r="${ref}"${attrs} t="inlineStr"><is><t xml:space="preserve">${encoder(nom)}</t></is></c>`;
    const modifie = Buffer.from(xml.replace(cellule[0], () => neuve), "utf8");
    return ecrireZip(entrees.map((e) => (e.nom === chemin ? { nom: e.nom, donnees: modifie } : e)));
  } catch {
    return xlsx;
  }
}

/** Contenu du téléchargement : vierge nommé d'après le commerce (ex. mobooz.xlsx), démo, guide. */
export function composerLivraison(titre: string, nomSalon: string, f: { demo?: Buffer; vierge?: Buffer; guide?: Buffer }): { nom: string; donnees: Buffer } {
  const base = slugifier(titre);
  const entrees: EntreeZip[] = [];
  if (f.vierge) entrees.push({ nom: `${slugifier(nomSalon) || "vierge"}.xlsx`, donnees: personnaliserXlsx(f.vierge, nomSalon) });
  if (f.demo) entrees.push({ nom: `${base}-demo.xlsx`, donnees: f.demo });
  if (f.guide) entrees.push({ nom: `${base}-guide.pdf`, donnees: f.guide });
  return { nom: `nayora-${base}.zip`, donnees: ecrireZip(entrees) };
}
