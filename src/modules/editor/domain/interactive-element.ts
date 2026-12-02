/**
 * Éléments interactifs — le contrat entre l'éditeur et le lecteur.
 *
 * Deux représentations, une seule vérité :
 *  - l'enregistrement normalisé 0..1 (`PageElement`) est la source de vérité ;
 *  - la pastille dessinée dans Fabric n'est qu'une projection, reconstruite à
 *    chaque ouverture et exclue de la sérialisation du scene graph.
 *
 * Ce choix évite le piège classique : faire vivre la géométrie d'un CTA dans
 * le JSON Fabric oblige à la relire après `loadFromJSON`, où les propriétés
 * personnalisées se perdent silencieusement à chaque changement de version.
 * Ici, perdre la projection ne perd rien — on la redessine.
 *
 * Le lecteur public, lui, ne consomme que le normalisé : c'est ce qui rend le
 * même document lisible sur un téléphone en portrait et sur un écran 5K.
 */

export const ELEMENT_KINDS = [
  "LINK",
  "BUTTON_WHATSAPP",
  "VIDEO",
  "AUDIO",
  "QR",
  "EMBED",
] as const;

export type ElementKind = (typeof ELEMENT_KINDS)[number];

/** Kinds proposés dans l'inspecteur. Les autres restent réservés au lecteur. */
export const INSERTABLE_KINDS: readonly ElementKind[] = [
  "QR",
  "BUTTON_WHATSAPP",
  "LINK",
  "VIDEO",
];

export interface NormalizedBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface PixelRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface PageSize {
  readonly widthPx: number;
  readonly heightPx: number;
}

export interface ElementPreset {
  readonly kind: ElementKind;
  readonly label: string;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly fill: string;
  readonly ink: string;
  readonly glyph: string;
  /** Libellé du champ principal dans l'inspecteur. */
  readonly fieldLabel: string;
  readonly placeholder: string;
}

export const ELEMENT_PRESETS: Record<ElementKind, ElementPreset> = {
  QR: {
    kind: "QR",
    label: "Scanner pour ouvrir",
    widthPx: 420,
    heightPx: 420,
    fill: "#0C0E13",
    ink: "#F5F1E8",
    glyph: "▦",
    fieldLabel: "Destination",
    placeholder: "Le QR encode l'adresse publique de ce cahier.",
  },
  BUTTON_WHATSAPP: {
    kind: "BUTTON_WHATSAPP",
    label: "Écrire sur WhatsApp",
    widthPx: 640,
    heightPx: 132,
    fill: "#25D366",
    ink: "#0B2E1B",
    glyph: "✆",
    fieldLabel: "Numéro (format international)",
    placeholder: "33 6 12 34 56 78",
  },
  LINK: {
    kind: "LINK",
    label: "En savoir plus",
    widthPx: 640,
    heightPx: 132,
    fill: "#C6A15B",
    ink: "#171008",
    glyph: "→",
    fieldLabel: "Adresse du lien",
    placeholder: "https://exemple.fr/offre",
  },
  VIDEO: {
    kind: "VIDEO",
    label: "Lire la vidéo",
    widthPx: 720,
    heightPx: 405,
    fill: "#1B1F2A",
    ink: "#F5F1E8",
    glyph: "▶",
    fieldLabel: "Adresse de la vidéo",
    placeholder: "https://exemple.fr/film.mp4",
  },
  AUDIO: {
    kind: "AUDIO",
    label: "Écouter",
    widthPx: 560,
    heightPx: 132,
    fill: "#1B1F2A",
    ink: "#F5F1E8",
    glyph: "♪",
    fieldLabel: "Adresse de l'audio",
    placeholder: "https://exemple.fr/piste.mp3",
  },
  EMBED: {
    kind: "EMBED",
    label: "Ouvrir",
    widthPx: 640,
    heightPx: 360,
    fill: "#1B1F2A",
    ink: "#F5F1E8",
    glyph: "◎",
    fieldLabel: "Adresse à intégrer",
    placeholder: "https://exemple.fr",
  },
};

/** En dessous, l'élément devient insaisissable à la souris. */
const MIN_NORMALIZED = 0.01;

const DECIMALS = 5;

function round(value: number): number {
  const factor = 10 ** DECIMALS;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Convertit une géométrie en pixels du document vers le repère normalisé.
 *
 * Deux garanties que le serveur exige (schéma Zod) : les dimensions sont
 * strictement positives, et rien ne dépasse [0,1]. Un élément poussé hors de
 * la page au glisser-déposer serait sinon refusé au moment de l'autosave —
 * l'utilisateur perdrait sa manipulation sans comprendre pourquoi.
 */
export function toNormalizedBounds(rect: PixelRect, page: PageSize): NormalizedBounds {
  const pageWidth = page.widthPx > 0 ? page.widthPx : 1;
  const pageHeight = page.heightPx > 0 ? page.heightPx : 1;

  const width = round(clamp(rect.width / pageWidth, MIN_NORMALIZED, 1));
  const height = round(clamp(rect.height / pageHeight, MIN_NORMALIZED, 1));

  // L'arrondi peut décaler la borne haute : on ré-étrangle après coup.
  const x = round(clamp(rect.left / pageWidth, 0, Math.max(0, 1 - width)));
  const y = round(clamp(rect.top / pageHeight, 0, Math.max(0, 1 - height)));

  return { x, y, width, height };
}

/** Réciproque exacte de `toNormalizedBounds`, utilisée pour redessiner. */
export function fromNormalizedBounds(bounds: NormalizedBounds, page: PageSize): PixelRect {
  return {
    left: bounds.x * page.widthPx,
    top: bounds.y * page.heightPx,
    width: Math.max(1, bounds.width * page.widthPx),
    height: Math.max(1, bounds.height * page.heightPx),
  };
}

/** Configuration initiale d'un élément : jamais vide quand un champ est requis. */
export function defaultConfig(kind: ElementKind): Record<string, unknown> {
  switch (kind) {
    case "BUTTON_WHATSAPP":
      return { phone: "", message: "Bonjour, je vous contacte depuis votre cahier." };
    case "LINK":
    case "VIDEO":
    case "AUDIO":
    case "EMBED":
      return { url: "" };
    case "QR":
      return {};
  }
}

export interface ElementDraft {
  readonly label: string;
  readonly config: Record<string, unknown>;
}

export interface ElementIssue {
  readonly field: "label" | "phone" | "url";
  readonly message: string;
}

const HTTP_URL = /^https?:\/\/[^\s]+$/i;

/**
 * Valide avant écriture, pas après.
 *
 * Le serveur accepterait `{ phone: "abc" }` sans broncher — le schéma Zod ne
 * connaît pas la sémantique WhatsApp. C'est donc ici, et seulement ici, qu'on
 * empêche de publier un bouton qui n'ouvre rien.
 */
export function validateElement(kind: ElementKind, draft: ElementDraft): ElementIssue[] {
  const issues: ElementIssue[] = [];

  const label = draft.label.trim();
  if (label.length === 0) {
    issues.push({ field: "label", message: "Le libellé est obligatoire." });
  } else if (label.length > 80) {
    issues.push({ field: "label", message: "80 caractères maximum." });
  }

  if (kind === "QR") return issues;

  if (kind === "BUTTON_WHATSAPP") {
    const digits = String(draft.config.phone ?? "").replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 15) {
      issues.push({
        field: "phone",
        message: "Numéro invalide : 8 à 15 chiffres, indicatif pays inclus.",
      });
    }
    const message = String(draft.config.message ?? "");
    if (message.length > 300) {
      issues.push({ field: "phone", message: "Message trop long (300 caractères max)." });
    }
    return issues;
  }

  const url = String(draft.config.url ?? "").trim();
  if (url.length === 0) {
    issues.push({ field: "url", message: "L'adresse est obligatoire." });
  } else if (!HTTP_URL.test(url)) {
    issues.push({ field: "url", message: "L'adresse doit commencer par http:// ou https://." });
  }

  return issues;
}

/** Un élément est publiable dès qu'il ne reste aucun problème bloquant. */
export function isPublishableElement(kind: ElementKind, draft: ElementDraft): boolean {
  return validateElement(kind, draft).length === 0;
}
