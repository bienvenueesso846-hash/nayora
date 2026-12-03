/**
 * Grille éditoriale — la seule source de vérité géométrique d'une page.
 *
 * Un magazine ne se compose pas « au feeling » : il se compose sur une grille.
 * Toutes les positions du moteur en découlent, ce qui garantit qu'une page de
 * 3 paragraphes et une page de 12 paragraphes partagent le même rythme.
 *
 * Unité de base : la ligne de base. Tout bloc de texte se pose sur un multiple
 * de cette ligne, sinon deux colonnes voisines finissent par danser.
 */

export interface PageGeometry {
  readonly widthPx: number;
  readonly heightPx: number;
}

export interface EditorialGrid {
  readonly width: number;
  readonly height: number;
  /** Marge extérieure : 7,8 % de la largeur, plancher 180 px à 300 dpi. */
  readonly margin: number;
  /** Gouttière entre colonnes. */
  readonly gutter: number;
  /** Largeur d'une colonne du module à 12. */
  readonly column: number;
  readonly columns: number;
  readonly contentWidth: number;
  readonly contentHeight: number;
  /** Pas vertical : tout se cale dessus. */
  readonly baseline: number;
}

export const MODULE_COLUMNS = 12;

export function editorialGrid(geometry: PageGeometry): EditorialGrid {
  const margin = Math.max(180, Math.round(geometry.widthPx * 0.078));
  const gutter = Math.round(geometry.widthPx * 0.0169);
  const contentWidth = geometry.widthPx - margin * 2;
  const column = Math.floor((contentWidth - gutter * (MODULE_COLUMNS - 1)) / MODULE_COLUMNS);
  const baseline = Math.round(geometry.widthPx * 0.0153);

  return {
    width: geometry.widthPx,
    height: geometry.heightPx,
    margin,
    gutter,
    column,
    columns: MODULE_COLUMNS,
    contentWidth,
    contentHeight: geometry.heightPx - margin * 2,
    baseline,
  };
}

/** Largeur cumulée de `span` colonnes, gouttières comprises. */
export function span(grid: EditorialGrid, columns: number): number {
  const safe = Math.max(1, Math.min(columns, grid.columns));
  return grid.column * safe + grid.gutter * (safe - 1);
}

/** Abscisse de départ de la colonne `index` (base 0). */
export function columnX(grid: EditorialGrid, index: number): number {
  return grid.margin + index * (grid.column + grid.gutter);
}

/** Cale une ordonnée sur la ligne de base la plus proche (vers le haut). */
export function snap(grid: EditorialGrid, y: number): number {
  return Math.round(y / grid.baseline) * grid.baseline;
}

/** Ordonnée de la n-ième ligne de base sous la marge haute. */
export function line(grid: EditorialGrid, index: number): number {
  return grid.margin + index * grid.baseline;
}

/** Dernière ligne de base utilisable au-dessus de la marge basse. */
export function lastLine(grid: EditorialGrid): number {
  return grid.height - grid.margin;
}

/**
 * Zone de pied de page : au-delà, on n'écrit plus que le folio. Réserver cette
 * bande évite qu'un dernier paragraphe vienne toucher la pagination.
 */
export function footerBand(grid: EditorialGrid): { top: number; height: number } {
  const height = grid.baseline * 3;
  return { top: grid.height - grid.margin + Math.round(grid.baseline * 0.4), height };
}
