/** Textes longs : découpés, condensés partie par partie, puis composés en un seul document. */
export const SEUIL_MOTS = 3000;
export const MORCEAU_MOTS = 2400;

export function decouper(texte: string, taille = MORCEAU_MOTS): string[] {
  const mots = texte.split(/\s+/).filter(Boolean);
  return Array.from({ length: Math.ceil(mots.length / taille) }, (_, i) => mots.slice(i * taille, (i + 1) * taille).join(" "));
}
