import { createHash } from "node:crypto";

/**
 * Compte du propriétaire du site, gardé sous forme d'empreinte SHA-256 (le dépôt est public).
 * Il teste sans payer, sans aucun réglage sur l'hébergeur.
 */
const PROPRIETAIRE = "53dca218f368ba9ad4945625cea88cc369917254b6245702e3f28cfc4443895e";

/**
 * Comptes autorisés à tout essayer sans payer (variable EMAILS_TEST, séparée par des virgules).
 * Variable vide : personne. L'inscription ne vérifiant pas les e-mails, le compte
 * doit être créé par son propriétaire avant d'ajouter l'adresse ici.
 */
export const COMMANDE_TEST = "test";

export function estTesteur(email: string, liste: string | undefined): boolean {
  const adresses = (liste ?? "").split(",").map((a) => a.trim().toLowerCase()).filter(Boolean);
  const adresse = email.trim().toLowerCase();
  return adresses.includes(adresse) || createHash("sha256").update(adresse).digest("hex") === PROPRIETAIRE;
}
