/**
 * Système typographique.
 *
 * Deux familles seulement, et des rôles — pas des tailles au hasard. Un
 * magazine premium se reconnaît à ceci : la hiérarchie est constante d'une page
 * à l'autre. Georgia porte la voix (titres, chapôs, citations), Inter porte
 * l'information (texte courant, légendes), Courier porte les repères
 * techniques (folios, sur-titres, crédits).
 *
 * Toutes les tailles dérivent de la grille : la largeur de page décide de tout,
 * donc changer de format ne casse pas la hiérarchie.
 */

import type { EditorialGrid } from "./grid";
import type { Palette } from "../page-composition";

export const SERIF = "Georgia";
export const SANS = "Inter";
export const MONO = "Courier New";

export interface TypeRole {
  readonly family: string;
  readonly size: number;
  readonly lineHeight: number;
  readonly weight: "normal" | "bold" | "300" | "500";
  readonly tracking: number;
  readonly upper: boolean;
}

export interface TypeSystem {
  /** Titre de couverture : la seule fois où l'on a le droit d'être énorme. */
  readonly display: TypeRole;
  /** Titre de chapitre / de dossier. */
  readonly chapter: TypeRole;
  /** Chapô : introduction de lecture, en serif. */
  readonly deck: TypeRole;
  /** Texte courant. */
  readonly body: TypeRole;
  /** Texte courant en petit corps (notes, crédits). */
  readonly small: TypeRole;
  /** Citation détachée. */
  readonly quote: TypeRole;
  /** Sur-titre en capitales espacées. */
  readonly kicker: TypeRole;
  /** Folio et repères. */
  readonly folio: TypeRole;
  /** Intertitre interne à un texte. */
  readonly heading: TypeRole;
}

export function typeSystem(grid: EditorialGrid): TypeSystem {
  const w = grid.width;
  // Échelle modulaire : chaque palier vaut ~0,58 du précédent. Serrer l'échelle
  // donne une page de journal ; l'ouvrir donne une page de magazine.
  const display = Math.round(w * 0.101);
  const chapter = Math.round(w * 0.0605);
  const deck = Math.round(w * 0.0272);
  const body = Math.round(w * 0.0186);
  const small = Math.round(w * 0.0149);
  const caption = Math.round(w * 0.0121);

  return {
    display: { family: SERIF, size: display, lineHeight: 0.95, weight: "bold", tracking: -10, upper: false },
    chapter: { family: SERIF, size: chapter, lineHeight: 1.02, weight: "bold", tracking: -6, upper: false },
    deck: { family: SERIF, size: deck, lineHeight: 1.42, weight: "normal", tracking: 0, upper: false },
    body: { family: SANS, size: body, lineHeight: 1.62, weight: "normal", tracking: 0, upper: false },
    small: { family: SANS, size: small, lineHeight: 1.55, weight: "normal", tracking: 0, upper: false },
    quote: { family: SERIF, size: Math.round(w * 0.0295), lineHeight: 1.28, weight: "normal", tracking: -4, upper: false },
    kicker: { family: MONO, size: caption, lineHeight: 1.2, weight: "normal", tracking: 260, upper: true },
    folio: { family: MONO, size: caption, lineHeight: 1.2, weight: "normal", tracking: 200, upper: true },
    heading: { family: SERIF, size: Math.round(w * 0.0232), lineHeight: 1.22, weight: "bold", tracking: 0, upper: false },
  };
}

export interface InkSet {
  readonly paper: string;
  readonly ink: string;
  readonly muted: string;
  readonly accent: string;
}

/**
 * Encre d'une page sombre.
 *
 * La couverture et le colophon sont imprimés en encre pleine : le papier devient
 * la couleur de l'encre, le texte passe en clair. On ne « dark mode » pas une
 * page — on inverse les rôles, ce qui donne au passage un contraste vérifiable.
 */
export function darkInk(palette: Palette): InkSet {
  return {
    paper: palette.ink,
    ink: "#FBF8F1",
    muted: "#B9B2A4",
    accent: palette.accent,
  };
}

export function lightInk(palette: Palette): InkSet {
  return { paper: palette.paper, ink: palette.ink, muted: palette.muted, accent: palette.accent };
}
