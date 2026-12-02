/**
 * Plan de renditions d'un asset image.
 *
 * Une image importée n'est jamais servie en un seul fichier : un lecteur de
 * cahier sur téléphone n'a pas besoin de 2 400 px, et une vignette de
 * médiathèque encore moins. On produit donc trois tailles, avec la règle
 * qu'aucune rendition ne dépasse l'original — agrandir ne crée pas de détail,
 * seulement des octets.
 */

export interface RenditionSpec {
  /** Suffixe de la clé de stockage. */
  readonly suffix: "thumb" | "medium" | "full";
  /** Largeur cible ; la hauteur suit le ratio. */
  readonly targetWidth: number;
  /** Qualité WebP ; plus la vignette est petite, plus on peut compresser. */
  readonly quality: number;
}

export interface PlannedRendition extends RenditionSpec {
  readonly width: number;
  readonly height: number;
}

export const RENDITION_SPECS: readonly RenditionSpec[] = [
  { suffix: "thumb", targetWidth: 320, quality: 72 },
  { suffix: "medium", targetWidth: 1280, quality: 80 },
  { suffix: "full", targetWidth: 2400, quality: 86 },
];

/**
 * @param width largeur de l'original après traitement
 * @returns les renditions à produire, de la plus petite à la plus grande,
 *          dédupliquées par largeur (une image de 400 px ne produit pas deux
 *          fichiers de 320 et 400 px).
 */
export function planRenditions(width: number, height: number): PlannedRendition[] {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return [];
  }

  const seen = new Set<number>();
  const planned: PlannedRendition[] = [];

  for (const spec of RENDITION_SPECS) {
    const target = Math.min(spec.targetWidth, width);
    if (seen.has(target)) continue;
    seen.add(target);

    planned.push({
      ...spec,
      width: Math.round(target),
      // `Math.max(1, …)` : un panorama très large peut donner une hauteur
      // inférieure à un pixel, que Sharp refuserait.
      height: Math.max(1, Math.round((height / width) * target)),
    });
  }

  return planned;
}

/** Clé de stockage d'une rendition, dérivée de celle de l'original. */
export function renditionKey(originalKey: string, suffix: RenditionSpec["suffix"]): string {
  const dot = originalKey.lastIndexOf(".");
  if (dot === -1) return `${originalKey}-${suffix}.webp`;
  return `${originalKey.slice(0, dot)}-${suffix}.webp`;
}
