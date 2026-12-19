/**
 * Cycle de vie d'une prestation.
 *
 *   brouillon → a_payer → payee → en_cours → livree
 *                  └──────────────→ annulee (tant que rien n'est livré)
 *
 * Le paiement est confirmé uniquement par le serveur après relecture chez FedaPay
 * (jamais par le navigateur). Le propriétaire fait avancer payee → en_cours → livree.
 */

export const STATUTS = ["brouillon", "a_payer", "payee", "en_cours", "livree", "annulee"] as const;
export type Statut = (typeof STATUTS)[number];

export const LIBELLES: Record<Statut, string> = {
  brouillon: "Brouillon",
  a_payer: "À payer",
  payee: "Payée, en attente de démarrage",
  en_cours: "En cours de fabrication",
  livree: "Livrée",
  annulee: "Annulée",
};

const SUITES: Record<Statut, readonly Statut[]> = {
  brouillon: ["a_payer", "annulee"],
  a_payer: ["payee", "annulee"],
  payee: ["en_cours", "livree"],
  en_cours: ["livree"],
  livree: [],
  annulee: [],
};

export function estStatut(v: unknown): v is Statut {
  return typeof v === "string" && (STATUTS as readonly string[]).includes(v);
}

export function peutPasser(de: Statut, vers: Statut): boolean {
  return SUITES[de].includes(vers);
}

/** Le client peut modifier sa demande tant que le propriétaire n'a pas commencé. */
export function brouillonModifiable(s: Statut): boolean {
  return s === "brouillon" || s === "a_payer";
}

/** Les livrables ne sont téléchargeables que si la prestation est payée et livrée. */
export function livrableAccessible(s: Statut): boolean {
  return s === "livree";
}
