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
export function paletteFromBrand(brand: BrandTokens | undefined): Palette {
  if (!brand) return DEFAULT_PALETTE;
  const accent = brand.palette[0] ?? DEFAULT_PALETTE.accent;
  const ink = brand.palette.find((hex) => hex.toUpperCase() !== accent.toUpperCase()) ?? DEFAULT_PALETTE.ink;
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

export function blueprintFor(
  type: ProjectType,
  input: BlueprintInput,
  palette: Palette = DEFAULT_PALETTE,
): BlueprintPage[] {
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
