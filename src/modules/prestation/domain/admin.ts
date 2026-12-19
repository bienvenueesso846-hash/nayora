import { estTesteur } from "@/modules/commande/domain/testeur";

/**
 * Le propriétaire du site (reconnu par l'empreinte de son adresse) et les adresses
 * listées dans ADMIN_EMAILS. Variable vide : seul le propriétaire.
 */
export function estAdmin(email: string, liste: string | undefined = process.env.ADMIN_EMAILS): boolean {
  return estTesteur(email, liste);
}
