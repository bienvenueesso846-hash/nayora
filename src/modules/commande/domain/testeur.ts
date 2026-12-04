/**
 * Comptes autorisés à tout essayer sans payer (variable EMAILS_TEST, séparée par des virgules).
 * Variable vide : personne. L'inscription ne vérifiant pas les e-mails, le compte
 * doit être créé par son propriétaire avant d'ajouter l'adresse ici.
 */
export const COMMANDE_TEST = "test";

export function estTesteur(email: string, liste: string | undefined): boolean {
  const adresses = (liste ?? "").split(",").map((a) => a.trim().toLowerCase()).filter(Boolean);
  return adresses.includes(email.trim().toLowerCase());
}
