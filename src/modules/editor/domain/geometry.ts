/**
 * Géométrie du canvas — fonctions pures, zéro dépendance.
 *
 * Toutes les opérations d'édition (déplacement, redimensionnement, alignement,
 * sérialisation) passent par ces primitives. Les avoir hors de React et hors de
 * Fabric rend le moteur testable et rejouable côté serveur pour l'export.
 */

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

/** Rectangle en pixels "monde" (référentiel de la page, pas de l'écran). */
export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Rectangle normalisé 0..1, tel que stocké dans `PageElement`.
 * Indépendant du DPI : la même valeur pilote l'aperçu 96 DPI et le print 300 DPI.
 */
export interface NormalizedRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface CanvasSize {
  readonly width: number;
  readonly height: number;
}

export function rect(left: number, top: number, width: number, height: number): Rect {
  return { left, top, width, height };
}

export function right(r: Rect): number {
  return r.left + r.width;
}

export function bottom(r: Rect): number {
  return r.top + r.height;
}

export function center(r: Rect): Vec2 {
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export function area(r: Rect): number {
  return Math.max(0, r.width) * Math.max(0, r.height);
}

export function fromTwoPoints(a: Vec2, b: Vec2): Rect {
  return {
    left: Math.min(a.x, b.x),
    top: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
}

export function inflate(r: Rect, amount: number): Rect {
  return {
    left: r.left - amount,
    top: r.top - amount,
    width: r.width + amount * 2,
    height: r.height + amount * 2,
  };
}

export function intersects(a: Rect, b: Rect): boolean {
  return !(
    right(a) <= b.left ||
    right(b) <= a.left ||
    bottom(a) <= b.top ||
    bottom(b) <= a.top
  );
}

/** Intersection, ou `null` si les rectangles sont disjoints. */
export function intersection(a: Rect, b: Rect): Rect | null {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const rightEdge = Math.min(right(a), right(b));
  const bottomEdge = Math.min(bottom(a), bottom(b));
  if (rightEdge <= left || bottomEdge <= top) return null;
  return { left, top, width: rightEdge - left, height: bottomEdge - top };
}

export function containsRect(outer: Rect, inner: Rect, tolerance = 0): boolean {
  return (
    inner.left >= outer.left - tolerance &&
    inner.top >= outer.top - tolerance &&
    right(inner) <= right(outer) + tolerance &&
    bottom(inner) <= bottom(outer) + tolerance
  );
}

/**
 * Boîte englobante alignée sur les axes d'un rectangle pivoté.
 *
 * Indispensable pour l'alignement et les guides : un texte à 30° ne se cale
 * pas sur son cadre local mais sur son emprise réelle à l'écran.
 * On travaille sur le centre (Fabric applique la rotation autour de l'origine,
 * pas du centre — la conversion est faite une fois, ici).
 */
export function rotatedBounds(r: Rect, angleDeg: number): Rect {
  const normalized = ((angleDeg % 360) + 360) % 360;
  if (normalized === 0) return r;

  const rad = (normalized * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const w = r.width * cos + r.height * sin;
  const h = r.width * sin + r.height * cos;
  const c = center(r);

  return { left: c.x - w / 2, top: c.y - h / 2, width: w, height: h };
}

export function toNormalized(r: Rect, size: CanvasSize): NormalizedRect {
  if (size.width <= 0 || size.height <= 0) {
    throw new RangeError("Canvas size must be strictly positive.");
  }
  return {
    x: round(r.left / size.width, 6),
    y: round(r.top / size.height, 6),
    width: round(r.width / size.width, 6),
    height: round(r.height / size.height, 6),
  };
}

export function fromNormalized(n: NormalizedRect, size: CanvasSize): Rect {
  return {
    left: n.x * size.width,
    top: n.y * size.height,
    width: n.width * size.width,
    height: n.height * size.height,
  };
}

/**
 * Ramène un rectangle dans les bornes de la page.
 *
 * Un élément doit pouvoir déborder volontairement (fond perdu, image plein
 * cadre) : `allowOverflow` laisse passer, sinon on contraint. On ne redimensionne
 * jamais, on translate — déformer un logo serait pire que le décaler.
 */
export function clampToPage(r: Rect, size: CanvasSize, allowOverflow = false): Rect {
  if (allowOverflow) return r;
  const left = clamp(r.left, 0, Math.max(0, size.width - r.width));
  const top = clamp(r.top, 0, Math.max(0, size.height - r.height));
  if (left === r.left && top === r.top) return r;
  return { ...r, left, top };
}

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(Math.max(value, min), max);
}

export function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** Écart minimal entre deux rectangles (0 s'ils se touchent ou se chevauchent). */
export function gapBetween(a: Rect, b: Rect): number {
  const dx = Math.max(b.left - right(a), a.left - right(b), 0);
  const dy = Math.max(b.top - bottom(a), a.top - bottom(b), 0);
  return Math.hypot(dx, dy);
}
