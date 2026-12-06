/**
 * Règles des deux plans : formats ouverts, nombre de créations, validation du brief.
 * Domaine pur : partagé par l'écran de saisie et, plus tard, par le serveur
 * (qui devra revalider : le navigateur n'est jamais cru sur parole).
 */

export const MOTS_MAX = 24_000;

/**
 * Les plans donnent des crédits, pas un nombre de créations : chaque création
 * en consomme selon son ampleur (voir COUTS). `credits` = base + bonus.
 */
export const PLANS = {
  essentiel: { nom: "Essentiel", prixFcfa: 2500, base: 250, bonus: 50, credits: 300 },
  prestige: { nom: "Prestige", prixFcfa: 5000, base: 600, bonus: 150, credits: 750 },
} as const;

export type PlanId = keyof typeof PLANS;

export const FORMATS = {
  flyer: { nom: "Flyer", plans: ["essentiel", "prestige"] },
  affiche: { nom: "Affiche", plans: ["essentiel"] },
  publicite: { nom: "Affiche publicitaire", plans: ["essentiel", "prestige"] },
  pageVente: { nom: "Page de vente", plans: ["essentiel", "prestige"] },
  magazine: { nom: "Magazine", plans: ["essentiel", "prestige"] },
  carrousel: { nom: "Carrousel", plans: ["essentiel", "prestige"] },
  document: { nom: "Texte transformé en document", plans: ["essentiel", "prestige"] },
  tableauVente: { nom: "Tableau de vente", plans: ["prestige"] },
  brochure: { nom: "Brochure sur mesure", plans: ["prestige"] },
} as const satisfies Record<string, { nom: string; plans: readonly PlanId[] }>;

export type FormatId = keyof typeof FORMATS;

/**
 * Crédits consommés par création, selon le travail fourni : une affiche (1 visuel)
 * coûte peu, un magazine (nombreuses pages, textes longs, illustrations) beaucoup.
 * Essentiel (300) : 10 affiches, ou 3 magazines ; Prestige (750) : 25 affiches, ou 7 magazines.
 */
export const COUTS = {
  affiche: 30,
  publicite: 30,
  flyer: 40,
  carrousel: 60,
  document: 70,
  pageVente: 80,
  tableauVente: 80,
  magazine: 100,
  brochure: 100,
} as const satisfies Record<keyof typeof FORMATS, number>;

export function formatsDuPlan(plan: PlanId): FormatId[] {
  return (Object.keys(FORMATS) as FormatId[]).filter((id) =>
    (FORMATS[id].plans as readonly PlanId[]).includes(plan),
  );
}

export function compterMots(texte: string): number {
  return texte.split(/\s+/).filter(Boolean).length;
}

export interface Brief {
  readonly plan: PlanId;
  readonly format: FormatId;
  readonly marque: string;
  readonly contenu: string;
  readonly whatsapp: string;
  readonly lien: string;
}

export function validerBrief(brief: Brief): string[] {
  const erreurs: string[] = [];
  if (!formatsDuPlan(brief.plan).includes(brief.format)) erreurs.push("Cette création n'est pas incluse dans ce plan.");
  if (brief.marque.trim().length < 2) erreurs.push("Indiquez le nom de votre marque ou activité.");
  const mots = compterMots(brief.contenu);
  if (mots < 10) erreurs.push("Décrivez votre besoin en au moins 10 mots.");
  if (mots > MOTS_MAX) erreurs.push("Votre texte dépasse 24 000 mots.");
  const chiffres = brief.whatsapp.replace(/\D/g, "");
  if (brief.whatsapp.trim() && (chiffres.length < 8 || chiffres.length > 15)) erreurs.push("Numéro WhatsApp invalide.");
  if (brief.lien.trim() && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(brief.lien.trim())) erreurs.push("Le lien doit commencer par http:// ou https://.");
  return erreurs;
}
