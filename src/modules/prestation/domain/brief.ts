import { PRODUITS, type ProduitId } from "./catalogue";

export interface Brief {
  readonly marque: string;
  readonly description: string;
  readonly whatsapp: string;
  readonly lien: string;
  readonly champs: Readonly<Record<string, string>>;
}

export const BRIEF_VIDE: Brief = { marque: "", description: "", whatsapp: "", lien: "", champs: {} };

const MAX_TEXTE = 8_000;

export function compterMots(texte: string): number {
  return texte.split(/\s+/).filter(Boolean).length;
}

/** Lit un objet inconnu (corps de requête, JSON en base) sans jamais le croire sur parole. */
export function lireBrief(brut: unknown): Brief {
  const o = (brut && typeof brut === "object" ? brut : {}) as Record<string, unknown>;
  const texte = (v: unknown) => (typeof v === "string" ? v.slice(0, MAX_TEXTE) : "");
  const champsBruts = (o.champs && typeof o.champs === "object" ? o.champs : {}) as Record<string, unknown>;
  const champs: Record<string, string> = {};
  for (const [k, v] of Object.entries(champsBruts)) {
    if (/^[a-zA-Z0-9_]{1,40}$/.test(k) && typeof v === "string") champs[k] = v.slice(0, MAX_TEXTE);
  }
  return {
    marque: texte(o.marque).slice(0, 120),
    description: texte(o.description),
    whatsapp: texte(o.whatsapp).slice(0, 40),
    lien: texte(o.lien).slice(0, 300),
    champs,
  };
}

/**
 * Ce qui manque, champ par champ. Règles déterministes : elles passent AVANT
 * l'assistant, qui ne sert qu'à poser des questions de précision en plus.
 */
export function manques(produit: ProduitId, brief: Brief): { champ: string; libelle: string }[] {
  const m: { champ: string; libelle: string }[] = [];
  if (brief.marque.trim().length < 2) m.push({ champ: "marque", libelle: "Le nom de votre marque ou activité" });
  if (compterMots(brief.description) < 10) m.push({ champ: "description", libelle: "Une description de votre besoin (au moins 10 mots)" });
  for (const c of PRODUITS[produit].champs) {
    if (c.requis && !(brief.champs[c.id] ?? "").trim()) m.push({ champ: c.id, libelle: c.libelle });
  }
  return m;
}

export function validerBrief(produit: ProduitId, brief: Brief): string[] {
  const erreurs = manques(produit, brief).map((x) => `À renseigner : ${x.libelle}.`);
  const chiffres = brief.whatsapp.replace(/\D/g, "");
  if (brief.whatsapp.trim() && (chiffres.length < 8 || chiffres.length > 15)) erreurs.push("Numéro WhatsApp invalide.");
  if (brief.lien.trim() && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(brief.lien.trim())) erreurs.push("Le lien doit commencer par http:// ou https://.");
  return erreurs;
}
