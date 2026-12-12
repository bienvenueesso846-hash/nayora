/** Outils partagés par les moteurs de rendu. */

export const echapper = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

export const photosSures = (p: string[]) => p.filter((u) => /^data:image\/(jpeg|png|webp)(;nayora=[\d.]+)?(;grille=[A-Za-z0-9_-]+)?;base64,[A-Za-z0-9+/=]+$/.test(u));

export function lignes(texte: string, parLigne: number): string[] {
  const sortie: string[] = [];
  for (const mot of texte.split(/\s+/).filter(Boolean)) {
    const derniere = sortie[sortie.length - 1];
    if (derniere !== undefined && derniere.length + mot.length < parLigne) sortie[sortie.length - 1] = `${derniere} ${mot}`;
    else sortie.push(mot);
  }
  return sortie;
}

/**
 * Réduit le corps jusqu'à ce que tout le texte tienne : rien ne déborde, et une
 * coupe (dernier recours) tombe toujours entre deux mots, signalée par « … ».
 */
export function ajuster(texte: string, largeur: number, lignesMax: number, max: number, min: number, chasse = 0.56): { taille: number; rangs: string[] } {
  const plusLong = Math.max(1, ...texte.split(/\s+/).map((m) => m.length));
  for (let taille = max; taille >= min; taille -= 2) {
    const parLigne = Math.floor(largeur / (taille * chasse));
    const rangs = lignes(texte, parLigne);
    if (rangs.length <= lignesMax && plusLong <= parLigne) return { taille, rangs };
  }
  const parLigne = Math.floor(largeur / (min * chasse));
  const tous = lignes(texte, parLigne).map((l) => (l.length > parLigne ? `${l.slice(0, parLigne - 1)}…` : l));
  const rangs = tous.slice(0, lignesMax);
  if (tous.length > lignesMax) rangs[rangs.length - 1] = `${(rangs[rangs.length - 1] ?? "").slice(0, parLigne - 2).replace(/[\s,;:.]+\S{0,2}$/, "")}…`;
  return { taille: min, rangs };
}
