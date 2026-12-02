/**
 * Presets de format et conversions d'unités.
 *
 * Règle du produit : le millimètre est l'unité de vérité, le pixel est un
 * artefact de rendu. Un cahier A4 reste un A4 qu'on l'affiche à 72 DPI à
 * l'écran ou qu'on l'imprime à 300 DPI. Stocker la taille en pixels en base
 * rendrait impossible un export print correct sans deviner le DPI d'origine.
 */

export const MM_PER_INCH = 25.4;
export const PT_PER_INCH = 72;

/** Résolution cible de l'export print. En dessous, les traits fins s'effilochent. */
export const PRINT_DPI = 300;
/** Résolution de travail du canvas écran : 2× pour les dalles Retina. */
export const SCREEN_DPI = 96;

export type FormatPresetId = "A6" | "A5" | "A4" | "A3" | "SQUARE" | "STORY" | "CUSTOM";
export type Orientation = "PORTRAIT" | "LANDSCAPE" | "SQUARE";

export interface PageFormat {
  readonly id: FormatPresetId;
  readonly label: string;
  /** Largeur native, orientation portrait, en millimètres. */
  readonly widthMm: number;
  readonly heightMm: number;
}

export interface RenderSpec {
  readonly widthPx: number;
  readonly heightPx: number;
  readonly dpi: number;
  readonly bleedMm: number;
  readonly safeMm: number;
}

/**
 * Formats natifs. Le carré et le story sont déjà "paysage" par nature :
 * on ne les retourne jamais, `orientation` y est forcée à SQUARE.
 */
export const FORMAT_PRESETS: Readonly<Record<Exclude<FormatPresetId, "CUSTOM">, PageFormat>> = {
  A6: { id: "A6", label: "A6 — 105 × 148 mm", widthMm: 105, heightMm: 148 },
  A5: { id: "A5", label: "A5 — 148 × 210 mm", widthMm: 148, heightMm: 210 },
  A4: { id: "A4", label: "A4 — 210 × 297 mm", widthMm: 210, heightMm: 297 },
  A3: { id: "A3", label: "A3 — 297 × 420 mm", widthMm: 297, heightMm: 420 },
  SQUARE: { id: "SQUARE", label: "Carré — 210 × 210 mm", widthMm: 210, heightMm: 210 },
  STORY: { id: "STORY", label: "Story — 108 × 192 mm", widthMm: 108, heightMm: 192 },
};

export function mmToPx(mm: number, dpi: number): number {
  return Math.round((mm / MM_PER_INCH) * dpi);
}

export function pxToMm(px: number, dpi: number): number {
  return (px / dpi) * MM_PER_INCH;
}

/** 1 mm = 2,8346 pt. Utilisé pour l'export PDF (pdf-lib travaille en points). */
export function mmToPt(mm: number): number {
  return (mm / MM_PER_INCH) * PT_PER_INCH;
}

export function resolveOrientation(format: PageFormat, orientation: Orientation): Orientation {
  if (format.id === "SQUARE" || format.id === "STORY") return "SQUARE";
  return orientation;
}

/**
 * Dimensions physiques finales, fonds perdus inclus.
 * Un imprimeur ne rogne jamais au trait : sans 3 mm de bleed, la moindre
 * dérive de coupe laisse un liseré blanc sur un fond pleine page.
 */
export function resolveFormat(
  format: PageFormat,
  orientation: Orientation = "PORTRAIT",
): { widthMm: number; heightMm: number; orientation: Orientation } {
  const effective = resolveOrientation(format, orientation);
  const swap = effective === "LANDSCAPE";
  return {
    widthMm: swap ? format.heightMm : format.widthMm,
    heightMm: swap ? format.widthMm : format.heightMm,
    orientation: effective,
  };
}

export function toRenderSpec(
  format: PageFormat,
  options: {
    orientation?: Orientation;
    dpi?: number;
    bleedMm?: number;
    safeMm?: number;
  } = {},
): RenderSpec {
  const { widthMm, heightMm } = resolveFormat(format, options.orientation ?? "PORTRAIT");
  const dpi = options.dpi ?? PRINT_DPI;
  return {
    widthPx: mmToPx(widthMm, dpi),
    heightPx: mmToPx(heightMm, dpi),
    dpi,
    bleedMm: options.bleedMm ?? 3,
    safeMm: options.safeMm ?? 5,
  };
}

/** Zone de sécurité en pixels, pour dessiner les guides de marge. */
export function safeAreaRect(spec: RenderSpec): { x: number; y: number; width: number; height: number } {
  const inset = mmToPx(spec.safeMm, spec.dpi);
  return {
    x: inset,
    y: inset,
    width: Math.max(0, spec.widthPx - inset * 2),
    height: Math.max(0, spec.heightPx - inset * 2),
  };
}

export function isFormatId(value: string): value is FormatPresetId {
  return value === "CUSTOM" || Object.prototype.hasOwnProperty.call(FORMAT_PRESETS, value);
}
