/**
 * Limiteur de débit en mémoire : freine les abus ordinaires (boucle, curiosité insistante).
 * Sur un hébergement sans état chaque instance a sa propre mémoire : c'est un garde-fou de
 * bon sens, pas une protection contre une attaque organisée.
 */
const fenetres = new Map<string, number[]>();

export function limite(cle: string, max: number, dureeMs: number, maintenant = Date.now()): boolean {
  const recents = (fenetres.get(cle) ?? []).filter((t) => maintenant - t < dureeMs);
  if (recents.length >= max) {
    fenetres.set(cle, recents);
    return false;
  }
  recents.push(maintenant);
  fenetres.set(cle, recents);
  if (fenetres.size > 5000) for (const [k, v] of fenetres) if (v.every((t) => maintenant - t >= dureeMs)) fenetres.delete(k);
  return true;
}
