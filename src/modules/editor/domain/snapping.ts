/**
 * Moteur de magnétisme et de guides d'alignement (façon InDesign).
 *
 * Fonction pure : on lui donne le rectangle déplacé, les autres objets et la
 * page, elle renvoie le delta à appliquer + les guides à dessiner. Aucun accès
 * à Fabric, au DOM ou au state React — donc testable au pixel près et
 * réutilisable côté serveur pour valider un layout généré par l'IA.
 *
 * Choix de conception : on n'aligne pas sur "tout ce qui bouge", mais sur des
 * candidats stables (bords et centres). Les centres ont une pénalité : à
 * distance égale, un bord gagne. Sans ce départage, un objet centré sur une
 * grille de trois éléments saute de cible en cible au moindre déplacement.
 */

import {
  bottom,
  center,
  right,
  type CanvasSize,
  type Rect,
} from "@/modules/editor/domain/geometry";

export type GuideOrientation = "vertical" | "horizontal";
export type GuideKind = "edge" | "center" | "page";

export interface SnapTarget {
  readonly id: string;
  readonly rect: Rect;
}

export interface Guide {
  readonly orientation: GuideOrientation;
  /** Position du guide sur l'axe perpendiculaire (x pour vertical). */
  readonly position: number;
  /** Étendue du trait, pour ne pas dessiner un guide sur toute la page. */
  readonly start: number;
  readonly end: number;
  readonly kind: GuideKind;
}

export interface SnapResult {
  /** Translation à appliquer pour que l'alignement soit exact. */
  readonly dx: number;
  readonly dy: number;
  readonly guides: readonly Guide[];
}

export interface SnapOptions {
  /** Tolérance en pixels écran. 8 px est le seuil qui "colle" sans contraindre. */
  readonly threshold?: number;
  readonly pageSize?: CanvasSize;
  /** Aligne aussi sur le centre de la page (activé par défaut). */
  readonly includePageCenter?: boolean;
}

const DEFAULT_THRESHOLD = 8;
/** À distance égale, un bord bat un centre. */
const CENTER_PENALTY = 0.5;
const EPSILON = 0.01;

interface Candidate {
  readonly value: number;
  readonly kind: GuideKind;
  readonly targetId: string | null;
  readonly targetRect: Rect | null;
}

interface AxisResolution {
  readonly delta: number;
  readonly matches: readonly Candidate[];
}

function collectCandidates(
  targets: readonly SnapTarget[],
  pageSize: CanvasSize | undefined,
  includePageCenter: boolean,
): Candidate[] {
  const candidates: Candidate[] = [];

  for (const target of targets) {
    candidates.push(
      { value: target.rect.left, kind: "edge", targetId: target.id, targetRect: target.rect },
      { value: center(target.rect).x, kind: "center", targetId: target.id, targetRect: target.rect },
      { value: right(target.rect), kind: "edge", targetId: target.id, targetRect: target.rect },
    );
  }

  if (pageSize) {
    candidates.push(
      { value: 0, kind: "page", targetId: null, targetRect: null },
      { value: pageSize.width, kind: "page", targetId: null, targetRect: null },
    );
    if (includePageCenter) {
      candidates.push({
        value: pageSize.width / 2,
        kind: "page",
        targetId: null,
        targetRect: null,
      });
    }
  }

  return candidates;
}

function collectCandidatesY(
  targets: readonly SnapTarget[],
  pageSize: CanvasSize | undefined,
  includePageCenter: boolean,
): Candidate[] {
  const candidates: Candidate[] = [];

  for (const target of targets) {
    candidates.push(
      { value: target.rect.top, kind: "edge", targetId: target.id, targetRect: target.rect },
      { value: center(target.rect).y, kind: "center", targetId: target.id, targetRect: target.rect },
      { value: bottom(target.rect), kind: "edge", targetId: target.id, targetRect: target.rect },
    );
  }

  if (pageSize) {
    candidates.push(
      { value: 0, kind: "page", targetId: null, targetRect: null },
      { value: pageSize.height, kind: "page", targetId: null, targetRect: null },
    );
    if (includePageCenter) {
      candidates.push({
        value: pageSize.height / 2,
        kind: "page",
        targetId: null,
        targetRect: null,
      });
    }
  }

  return candidates;
}

/**
 * Choisit le meilleur alignement sur un axe.
 * `movingValues` = bords + centre de l'objet déplacé, sur cet axe.
 */
function resolveAxis(
  movingValues: readonly { value: number; isCenter: boolean }[],
  candidates: readonly Candidate[],
  threshold: number,
): AxisResolution {
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestDelta = 0;

  for (const moving of movingValues) {
    for (const candidate of candidates) {
      const delta = candidate.value - moving.value;
      const distance = Math.abs(delta);
      if (distance > threshold) continue;

      const penalty =
        (candidate.kind === "center" ? CENTER_PENALTY : 0) + (moving.isCenter ? CENTER_PENALTY : 0);
      const score = distance + penalty;

      if (score < bestDistance) {
        bestDistance = score;
        bestDelta = delta;
      }
    }
  }

  if (!Number.isFinite(bestDistance)) {
    return { delta: 0, matches: [] };
  }

  // Tous les candidats qui s'alignent exactement avec le delta retenu :
  // c'est ce qui permet d'afficher plusieurs guides simultanément
  // (bord gauche + centre d'un autre objet, par exemple).
  const matches: Candidate[] = [];
  for (const moving of movingValues) {
    for (const candidate of candidates) {
      const delta = candidate.value - moving.value;
      if (Math.abs(delta - bestDelta) <= EPSILON) {
        matches.push(candidate);
      }
    }
  }

  return { delta: bestDelta, matches: dedupeCandidates(matches) };
}

function dedupeCandidates(candidates: readonly Candidate[]): Candidate[] {
  const seen = new Set<string>();
  const result: Candidate[] = [];
  for (const candidate of candidates) {
    const key = `${candidate.kind}:${candidate.value.toFixed(4)}:${candidate.targetId ?? "page"}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(candidate);
  }
  return result;
}

function buildGuides(
  orientation: GuideOrientation,
  moving: Rect,
  matches: readonly Candidate[],
): Guide[] {
  const guides: Guide[] = [];

  for (const match of matches) {
    const position = match.value;

    if (match.targetRect === null) {
      // Guide de page : il court sur toute la dimension utile.
      guides.push({
        orientation,
        position,
        start: orientation === "vertical" ? moving.top : moving.left,
        end:
          orientation === "vertical"
            ? Math.max(bottom(moving), moving.top + 1)
            : Math.max(right(moving), moving.left + 1),
        kind: "page",
      });
      continue;
    }

    const target = match.targetRect;
    guides.push({
      orientation,
      position,
      start:
        orientation === "vertical"
          ? Math.min(moving.top, target.top)
          : Math.min(moving.left, target.left),
      end:
        orientation === "vertical"
          ? Math.max(bottom(moving), bottom(target))
          : Math.max(right(moving), right(target)),
      kind: match.kind,
    });
  }

  return dedupeGuides(guides);
}

function dedupeGuides(guides: readonly Guide[]): Guide[] {
  const map = new Map<string, Guide>();
  for (const guide of guides) {
    const key = `${guide.orientation}:${guide.position.toFixed(3)}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, guide);
    } else {
      map.set(key, {
        ...existing,
        start: Math.min(existing.start, guide.start),
        end: Math.max(existing.end, guide.end),
        // Un guide de page prime visuellement sur un guide d'objet.
        kind: existing.kind === "page" || guide.kind === "page" ? "page" : existing.kind,
      });
    }
  }
  return [...map.values()];
}

/**
 * Calcule la translation de magnétisme.
 *
 * Le delta retourné est à AJOUTER à la position courante de l'objet. On ne
 * modifie jamais l'objet : l'appelant décide (drag en cours, layout IA, test).
 */
export function computeSnap(
  moving: Rect,
  targets: readonly SnapTarget[],
  options: SnapOptions = {},
): SnapResult {
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  const includePageCenter = options.includePageCenter ?? true;

  const xCandidates = collectCandidates(targets, options.pageSize, includePageCenter);
  const yCandidates = collectCandidatesY(targets, options.pageSize, includePageCenter);

  const movingCenter = center(moving);

  const x = resolveAxis(
    [
      { value: moving.left, isCenter: false },
      { value: movingCenter.x, isCenter: true },
      { value: right(moving), isCenter: false },
    ],
    xCandidates,
    threshold,
  );

  const y = resolveAxis(
    [
      { value: moving.top, isCenter: false },
      { value: movingCenter.y, isCenter: true },
      { value: bottom(moving), isCenter: false },
    ],
    yCandidates,
    threshold,
  );

  const guides = [
    ...buildGuides("vertical", moving, x.matches),
    ...buildGuides("horizontal", moving, y.matches),
  ];

  return { dx: x.delta, dy: y.delta, guides };
}

/** Magnétisme de grille simple (8 pt / 12 colonnes), sans guides. */
export function snapToGrid(value: number, gridSize: number): number {
  if (gridSize <= 0) return value;
  return Math.round(value / gridSize) * gridSize;
}

/**
 * Distribution équidistante sur un axe.
 * Utilisé par l'outil "répartir horizontalement" et par la génération IA, qui
 * doit produire des colonnes réellement régulières, pas approximatives.
 */
export function distributeEvenly(
  bounds: readonly Rect[],
  axis: "x" | "y",
): number[] {
  if (bounds.length < 3) return [];
  const sorted = [...bounds].sort((a, b) => (axis === "x" ? a.left - b.left : a.top - b.top));
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;

  const start = axis === "x" ? first.left : first.top;
  const end = axis === "x" ? right(last) : bottom(last);
  const totalSize = sorted.reduce(
    (sum, r) => sum + (axis === "x" ? r.width : r.height),
    0,
  );
  const gap = (end - start - totalSize) / (sorted.length - 1);

  const offsets: number[] = [];
  let cursor = start;
  for (const item of sorted) {
    offsets.push(cursor - (axis === "x" ? item.left : item.top));
    cursor += (axis === "x" ? item.width : item.height) + gap;
  }
  return offsets;
}
