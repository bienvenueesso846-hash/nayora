/** Règles des fichiers : le navigateur découpe, le serveur recolle (Vercel limite chaque requête à 4,5 Mo). */

export const TAILLE_MORCEAU = 3 * 1024 * 1024;
export const MAX_CLIENT = 25 * 1024 * 1024;
export const MAX_LIVRAISON = 200 * 1024 * 1024;
export const MAX_FICHIERS_CLIENT = 10;

export type RoleFichier = "client" | "livraison";

export function nombreMorceaux(taille: number): number {
  return Math.max(1, Math.ceil(taille / TAILLE_MORCEAU));
}

export function tailleMax(role: RoleFichier): number {
  return role === "client" ? MAX_CLIENT : MAX_LIVRAISON;
}

/** Nom sûr à afficher et à servir en téléchargement. */
export function nomSur(nom: string): string {
  const base = nom.split(/[\\/]/).pop() ?? "fichier";
  const propre = base
    .normalize("NFC")
    .replace(/[\u0000-\u001f<>:"|?*]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(-120);
  return propre || "fichier";
}

const CLIENT_OK = /^(image\/(jpeg|png|webp|gif|avif|svg\+xml)|application\/(pdf|zip|msword|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet|presentationml\.presentation)|vnd\.ms-excel)|text\/plain)$/;

/** Les clients joignent des images et des documents ; le propriétaire peut livrer n'importe quel format. */
export function typeAutorise(role: RoleFichier, type: string): boolean {
  return role === "livraison" ? type.length > 0 && type.length <= 120 : CLIENT_OK.test(type);
}

export function cleMorceau(prestationId: string, fichierId: string, n: number): string {
  return `prestations/${prestationId}/${fichierId}/${n}`;
}

export function formaterTaille(octets: number): string {
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`;
  return `${(octets / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}
