/**
 * Gabarits par type de projet.
 *
 * Un « Magazine » qui s'ouvre sur une page blanche n'est pas un magazine : le
 * type choisi doit déjà raconter une structure. Chaque gabarit enchaîne des
 * pages composées (voir `page-composition`) dans l'ordre où un lecteur les
 * traverse — couverture, promesse, preuve, matière, contact.
 *
 * Les libellés de section restent génériques à dessein : ils sont remplacés
 * par le contenu réel lors de l'analyse documentaire, mais une page neuve doit
 * déjà être lisible et équilibrée.
 */

import type { ProjectType } from "@prisma/client";
import { buildIssue } from "@/modules/project/domain/editorial/issue";
import { buildCatalog } from "@/modules/project/domain/editorial/catalog";
import { buildMenu } from "@/modules/project/domain/editorial/menu";
import type { BrandTokens } from "@/modules/brand/domain/brand-tokens";
import {
  DEFAULT_PALETTE,
  composeContact,
  composeCover,
  composeEditorial,
  composeGallery,
  composeMetrics,
  type DocumentIdentity,
  type Palette,
  type PageGeometry,
} from "@/modules/project/domain/page-composition";

export interface BlueprintPage {
  readonly name: string;
  readonly role: "COVER" | "INSIDE_COVER" | "CONTENT" | "SPREAD" | "BACK_COVER";
  readonly backgroundColor: string;
  readonly objects: unknown[];
}

export interface BlueprintInput {
  readonly title: string;
  readonly geometry: PageGeometry;
  readonly brandName: string;
  readonly pagination: boolean;
}

const KICKER_BY_TYPE: Record<string, string> = {
  MAGAZINE: "Magazine",
  FLYER: "Flyer",
  BROCHURE: "Brochure",
  CATALOG: "Catalogue",
  MENU: "Menu",
  REPORT: "Rapport",
  PRESENTATION: "Présentation",
};

/**
 * Palette de composition dérivée du brand kit.
 *
 * On ne réutilise pas telle quelle la palette de la marque : elle sert de
 * source pour l'accent et l'encre, mais le papier reste clair et le texte
 * secondaire reste neutre. Une charte peut être colorée ; une page imprimée
 * doit rester lisible.
 */
const HEX = /^#?[0-9a-f]{6}$/i;

/** Luminance relative WCAG — sert à décider ce qui écrit et ce qui souligne. */
function luminance(hex: string): number {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const s = channel / 255;
    return s <= 0.039_28 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (channels[0] ?? 0) + 0.7152 * (channels[1] ?? 0) + 0.0722 * (channels[2] ?? 0);
}

function chroma(hex: string): number {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return Math.max(r, g, b) - Math.min(r, g, b);
}

/**
 * Rôle de chaque couleur de la charte.
 *
 * On ne suppose pas l'ordre du tableau : une charte réelle arrive tantôt
 * [encre, accent], tantôt [accent, papier, gris]. Constaté en production, une
 * charte rangée dans cet ordre rendait le titre or sur papier crème — 2:1 de
 * contraste, illisible. La règle est donc physique : la couleur la plus sombre
 * écrit, la plus saturée souligne. Une charte sans couleur assez sombre retombe
 * sur l'encre de la maison : mieux vaut une page neutre qu'une page illisible.
 */
export function paletteFromBrand(brand: BrandTokens | undefined): Palette {
  if (!brand) return DEFAULT_PALETTE;

  const colors = brand.palette.filter((hex) => HEX.test(hex));
  if (colors.length === 0) return DEFAULT_PALETTE;

  const byLuminance = [...colors].sort((a, b) => luminance(a) - luminance(b));
  const darkest = byLuminance[0] ?? DEFAULT_PALETTE.ink;
  const ink = luminance(darkest) <= 0.55 ? darkest : DEFAULT_PALETTE.ink;

  const accent =
    colors
      .filter((hex) => hex !== darkest)
      .sort((a, b) => chroma(b) - chroma(a))
      .find((hex) => luminance(hex) > luminance(ink)) ?? DEFAULT_PALETTE.accent;

  return { ink, paper: DEFAULT_PALETTE.paper, accent, muted: DEFAULT_PALETTE.muted };
}

function identity(input: BlueprintInput, pageNumber: number, total: number, kicker?: string): DocumentIdentity {
  return {
    title: input.title,
    kicker: kicker ?? KICKER_BY_TYPE.MAGAZINE ?? "Document",
    brand: input.brandName,
    lead: "Une sélection resserrée, présentée avec le soin qu'elle mérite.",
    ...(input.pagination ? { pageNumber, totalPages: total } : {}),
  };
}

type Composer = (identity: DocumentIdentity, page: PageGeometry, palette: Palette) => unknown[];

interface BlueprintStep {
  readonly name: string;
  readonly role: BlueprintPage["role"];
  readonly compose: Composer;
}

function coverStep(kicker: string): BlueprintStep {
  return {
    name: "Couverture",
    role: "COVER",
    compose: (id, page, palette) => composeCover({ ...id, kicker }, page, palette),
  };
}

const EDITORIAL: BlueprintStep = {
  name: "Éditorial",
  role: "CONTENT",
  compose: (id, page, palette) =>
    composeEditorial(
      id,
      page,
      {
        heading: "Ce que ce document raconte",
        paragraphs: [
          "Un document se juge d'abord à ce qu'il laisse respirer. Cette page installe le propos : une idée par paragraphe, une mesure de ligne tenue, et une marge qui n'est jamais remplie pour remplir.",
          "Remplacez ce texte par votre contenu réel — l'analyse documentaire le fait automatiquement. La grille, elle, ne bouge pas : c'est elle qui garantit qu'un texte long reste lisible et qu'un texte court ne flotte pas.",
        ],
      },
      palette,
    ),
};

const METRICS: BlueprintStep = {
  name: "Indicateurs",
  role: "CONTENT",
  compose: (id, page, palette) =>
    composeMetrics(
      id,
      page,
      [
        { label: "Chiffre d'affaires", value: "4,2 M€", delta: "+18 %" },
        { label: "Marge brute", value: "47 %", delta: "+3 pts" },
        { label: "Export", value: "12 %", delta: "+34 %" },
      ],
      palette,
    ),
};

function galleryStep(name: string, slots: number): BlueprintStep {
  return {
    name,
    role: "CONTENT",
    compose: (id, page, palette) => composeGallery(id, page, { heading: name, slots }, palette),
  };
}

const CONTACT: BlueprintStep = {
  name: "Contact",
  role: "BACK_COVER",
  compose: (id, page, palette) =>
    composeContact(
      id,
      page,
      {
        lines: [
          "Parlons de votre prochain document.",
          "contact@nayora.app",
          "nayora.app",
        ],
      },
      palette,
    ),
};

/** Ordre des pages par type. Chaque entrée correspond à une page créée. */
const SEQUENCES: Record<string, readonly BlueprintStep[]> = {
  MAGAZINE: [coverStep("Magazine"), EDITORIAL, METRICS, galleryStep("Sélection", 4), CONTACT],
  BROCHURE: [coverStep("Brochure"), EDITORIAL, galleryStep("Pages intérieures", 4), CONTACT],
  CATALOG: [coverStep("Catalogue"), galleryStep("Produits", 6), CONTACT],
  MENU: [coverStep("Menu"), EDITORIAL, CONTACT],
  REPORT: [coverStep("Rapport"), METRICS, EDITORIAL, CONTACT],
  PRESENTATION: [coverStep("Présentation"), EDITORIAL, METRICS, CONTACT],
  FLYER: [coverStep("Flyer"), CONTACT],
};

const FALLBACK_SEQUENCE = SEQUENCES.FLYER as readonly BlueprintStep[];

/**
 * Le magazine n'est pas une suite de gabarits : c'est une édition.
 *
 * Les autres types restent sur la séquence courte (affiche, flyer, menu), mais
 * un magazine passe par le moteur éditorial : sommaire paginé pour de vrai,
 * colonnes équilibrées, page de données, page de portfolio, entretien et
 * colophon. C'est la différence entre « cinq pages jolies » et « un numéro ».
 */
export function blueprintFor(
  type: ProjectType,
  input: BlueprintInput,
  palette: Palette = DEFAULT_PALETTE,
): BlueprintPage[] {
  if (type === "MAGAZINE") {
    return buildIssue({
      title: input.title,
      geometry: input.geometry,
      brand: input.brandName,
      issue: "N° 01",
      year: String(new Date().getFullYear()),
      categories: "DESIGN / CULTURE / BUSINESS / ART DE VIVRE",
      tagline: "Penser le présent. Dessiner demain.",
      subtitle: "Une édition composée sur grille : hiérarchie constante, sommaire paginé, contrôle typographique.",
      palette,
    });
  }

  // Catalogue et carte suivent la même grammaire que le magazine : sommaire
  // paginé pour de vrai, grille régulière, prix alignés, contrôle typographique.
  if (type === "CATALOG") {
    return buildCatalog({
      title: input.title,
      geometry: input.geometry,
      brand: input.brandName,
      subtitle: "Objets choisis pour leur matière, leur usage et leur durée.",
      palette,
    });
  }

  if (type === "MENU") {
    return buildMenu({
      title: input.title,
      geometry: input.geometry,
      brand: input.brandName,
      subtitle: "Cuisine de saison, produits frais, service continu.",
      palette,
    });
  }

  const sequence = SEQUENCES[type] ?? FALLBACK_SEQUENCE;

  return sequence.map((step, index) => ({
    name: step.name,
    role: step.role,
    backgroundColor: palette.paper,
    objects: step.compose(
      identity(input, index + 1, sequence.length, KICKER_BY_TYPE[type]),
      input.geometry,
      palette,
    ),
  }));
}
