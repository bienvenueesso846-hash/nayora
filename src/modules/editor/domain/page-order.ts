/**
 * Ordonnancement des pages.
 *
 * Le déplacement d'une page est l'opération la plus risquée du multi-pages :
 * une seule position dupliquée et la contrainte différée PostgreSQL rejette
 * la transaction entière, en pleine session d'édition. On calcule donc le plan
 * de réindexation côté domaine, en une passe, avant d'écrire.
 *
 * On ne "swap" jamais deux positions : on décale la plage. C'est la seule
 * façon d'insérer une page au milieu sans trou ni collision.
 */

export interface PositionedPage {
  readonly id: string;
  readonly position: number;
}

export interface PageSlot {
  readonly id: string;
  readonly position: number;
}

/** Déplace un élément dans un tableau immuable. */
export function moveWithin<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to) return [...items];
  if (from < 0 || from >= items.length) return [...items];
  const target = clampIndex(to, items.length - 1);
  const copy = [...items];
  const [item] = copy.splice(from, 1);
  if (item === undefined) return [...items];
  copy.splice(target, 0, item);
  return copy;
}

export function clampIndex(index: number, max: number): number {
  if (max < 0) return 0;
  return Math.min(Math.max(index, 0), max);
}

/**
 * Plan de réindexation après déplacement d'une page.
 * Retourne uniquement les pages dont la position change (écriture minimale).
 */
export function planReorder(
  pages: readonly PositionedPage[],
  pageId: string,
  targetIndex: number,
): PageSlot[] {
  const ordered = [...pages].sort((a, b) => a.position - b.position);
  const from = ordered.findIndex((page) => page.id === pageId);
  if (from === -1) return [];

  const to = clampIndex(targetIndex, ordered.length - 1);
  if (from === to) return [];

  const reordered = moveWithin(ordered, from, to);
  const changes: PageSlot[] = [];

  reordered.forEach((page, index) => {
    if (page.position !== index) {
      changes.push({ id: page.id, position: index });
    }
  });

  return changes;
}

/** Réindexe 0..n-1 un ensemble de pages (réparation après import ou IA). */
export function normalizePositions(pages: readonly PositionedPage[]): PageSlot[] {
  const ordered = [...pages].sort((a, b) => a.position - b.position);
  const changes: PageSlot[] = [];
  ordered.forEach((page, index) => {
    if (page.position !== index) changes.push({ id: page.id, position: index });
  });
  return changes;
}

/**
 * Deux pages forment-elles une double page ?
 *
 * En mode "livre", la couverture (page 0) est seule, puis chaque paire
 * (1,2), (3,4)... s'affiche côte à côte. Une page marquée SPREAD occupe
 * déjà deux emplacements et ne doit jamais être appariée.
 */
export function isSpreadPair(
  page: { position: number; role: string },
  next: { position: number; role: string } | undefined,
): boolean {
  if (!next) return false;
  if (page.role === "COVER" || page.role === "SPREAD" || next.role === "SPREAD") return false;
  if (page.position === 0) return false;
  return next.position === page.position + 1;
}

/** Nombre d'emplacements occupés par une page dans le lecteur double page. */
export function slotWeight(page: { role: string }): number {
  return page.role === "SPREAD" ? 2 : 1;
}
