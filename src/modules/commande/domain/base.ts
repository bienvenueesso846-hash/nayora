/** Outils partagés par les moteurs de rendu. */

export const PALETTES = [
  ["#0b2f25", "#f8f2e4", "#f0bc45"], ["#0e1638", "#eef1ff", "#5fd4f5"], ["#2f0f38", "#fdf0fa", "#ff8fb8"],
  ["#14110b", "#f9f5ec", "#dcb65c"], ["#5f1a0e", "#fff4ec", "#ffc857"],
] as const;

export const echapper = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/** Même marque, mêmes couleurs ; marques différentes, couleurs variées. */
export const palette = (marque: string) => PALETTES[[...marque].reduce((n, c) => n + c.charCodeAt(0), 0) % PALETTES.length] ?? PALETTES[0];

export const photosSures = (p: string[]) => p.filter((u) => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u));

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
    const rangs = lignes(texte, parLigne + 1);
    if (rangs.length <= lignesMax && plusLong <= parLigne) return { taille, rangs };
  }
  const parLigne = Math.floor(largeur / (min * chasse));
  const tous = lignes(texte, parLigne + 1).map((l) => (l.length > parLigne ? `${l.slice(0, parLigne - 1)}…` : l));
  const rangs = tous.slice(0, lignesMax);
  if (tous.length > lignesMax) rangs[rangs.length - 1] = `${(rangs[rangs.length - 1] ?? "").slice(0, parLigne - 2).replace(/[\s,;:.]+\S{0,2}$/, "")}…`;
  return { taille: min, rangs };
}

/** Lit les dimensions dans l'en-tête JPEG : une photo en largeur ne doit pas être recadrée en hauteur. */
export function enLargeur(photo: string): boolean {
  if (!photo.startsWith("data:image/jpeg;base64,")) return false;
  const debut = photo.slice(23, 23 + 90_000);
  const o = atob(debut.slice(0, debut.length - (debut.length % 4)));
  const octet = (i: number) => o.charCodeAt(i);
  for (let i = 2; i + 9 < o.length && octet(i) === 0xff; i += 2 + octet(i + 2) * 256 + octet(i + 3)) {
    if (octet(i + 1) >= 0xc0 && octet(i + 1) <= 0xc2) return octet(i + 7) * 256 + octet(i + 8) > (octet(i + 5) * 256 + octet(i + 6)) * 1.1;
  }
  return false;
}
