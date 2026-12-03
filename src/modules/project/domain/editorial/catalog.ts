/**
 * Catalogue — la même grammaire que l'édition, appliquée à une collection.
 *
 * Ce qui distingue un catalogue professionnel d'une planche de photos : un
 * sommaire qui renvoie à de vraies pages, une grille de produits régulière où
 * chaque référence occupe exactement la même place, un prix aligné, et une
 * fiche produit qui isole un article au lieu de le répéter.
 *
 * L'image n'est jamais inventée : l'emplacement est annoncé, légendé et
 * remplaçable sans que la page bouge.
 */

import { type SceneObject, estimateTextLayout, rule, textbox } from "../page-composition";
import type { PageGeometry, Palette } from "../page-composition";
import {
  type BuiltPage,
  type ContentsEntry,
  type IssueContext,
  colophonPage,
  contentsPage,
  coverPage,
  footer,
  imageSlot,
  runningHead,
} from "./blocks";
import { editorialGrid, lastLine, line, span } from "./grid";
import { typeSystem, darkInk, lightInk, MONO, SANS, SERIF } from "./type-system";

export interface ProductItem {
  readonly name: string;
  readonly reference: string;
  readonly price: string;
  readonly material: string;
}

export interface CatalogSection {
  readonly title: string;
  readonly note: string;
  readonly items: readonly ProductItem[];
}

export interface CatalogInput {
  readonly title: string;
  readonly geometry: PageGeometry;
  readonly brand: string;
  readonly subtitle: string;
  readonly palette: Palette;
  readonly sections?: readonly CatalogSection[];
}

const PRODUCTS: readonly ProductItem[] = [
  { name: "Vase Haut", reference: "VT-01", price: "48 €", material: "Grès émaillé" },
  { name: "Vase Bas", reference: "VT-02", price: "42 €", material: "Grès émaillé" },
  { name: "Bol Ligne", reference: "BL-04", price: "26 €", material: "Porcelaine" },
  { name: "Assiette Creuse", reference: "AS-07", price: "22 €", material: "Porcelaine" },
  { name: "Carafe Ronde", reference: "CR-02", price: "38 €", material: "Verre soufflé" },
  { name: "Plateau Chêne", reference: "PL-05", price: "64 €", material: "Chêne massif" },
  { name: "Lampe Colonne", reference: "LP-03", price: "128 €", material: "Laiton brossé" },
  { name: "Coussin Trame", reference: "CS-06", price: "54 €", material: "Lin lavé" },
  { name: "Plaid Laine", reference: "PD-02", price: "96 €", material: "Laine mérinos" },
  { name: "Miroir Ovale", reference: "MI-01", price: "184 €", material: "Verre et frêne" },
  { name: "Banc Long", reference: "BN-03", price: "240 €", material: "Frêne huilé" },
  { name: "Tabouret", reference: "TB-02", price: "118 €", material: "Chêne massif" },
];

const DEFAULT_SECTIONS: readonly CatalogSection[] = [
  { title: "Table", note: "Grès émaillé et porcelaine, cuisson haute température.", items: PRODUCTS.slice(0, 6) },
  { title: "Lumière", note: "Laiton brossé, lin lavé, laine mérinos.", items: PRODUCTS.slice(6, 9).concat(PRODUCTS.slice(0, 3)) },
  { title: "Mobilier", note: "Frêne huilé et chêne massif, finitions à l'huile.", items: PRODUCTS.slice(9, 12).concat(PRODUCTS.slice(3, 6)) },
];

/** Grille de produits : cellules strictement égales, image décrite et créditée. */
function productGrid(
  ctx: IssueContext,
  section: CatalogSection,
  startIndex: number,
  top: number,
): SceneObject[] {
  const { grid, type, ink } = ctx;
  const columns = 2;
  const rows = Math.ceil(section.items.length / columns);
  const cellWidth = Math.round((grid.contentWidth - grid.gutter) / columns);

  const nameLayout = estimateTextLayout({
    text: section.items[0]?.name ?? "",
    fontSize: type.heading.size,
    width: cellWidth,
    fontFamily: SERIF,
    lineHeight: 1.18,
  });
  const metaHeight = Math.round(type.small.size * 1.5);
  const captionHeight = nameLayout.height + metaHeight + grid.baseline * 1.4;
  const available = lastLine(grid) - grid.baseline * 4 - top;
  const cellHeight = Math.floor((available - grid.gutter * (rows - 1)) / rows);
  const imageHeight = Math.max(grid.baseline * 8, cellHeight - captionHeight);

  const objects: SceneObject[] = [];
  for (const [index, item] of section.items.entries()) {
    const row = Math.floor(index / columns);
    const column = index % columns;
    const left = grid.margin + column * (cellWidth + grid.gutter);
    const cellTop = top + row * (cellHeight + grid.gutter);

    objects.push(
      // Le nom, la matière et le prix sont déjà sous le cadre : une légende qui
      // les répète fait doublon et vole de la hauteur à l'image.
      ...imageSlot(ctx, {
        left,
        top: cellTop,
        width: cellWidth,
        height: imageHeight,
        index: startIndex + index + 1,
      }),
    );

    const textTop = cellTop + imageHeight + grid.baseline * 1.9;
    objects.push(
      textbox({
        text: item.name,
        left,
        top: Math.round(textTop),
        width: cellWidth,
        fontSize: type.heading.size,
        color: ink.ink,
        family: SERIF,
        weight: "bold",
        lineHeight: 1.18,
      }),
      textbox({
        text: `${item.reference}  ·  ${item.material}  ·  ${item.price}`,
        left,
        top: Math.round(textTop + nameLayout.height + grid.baseline * 0.5),
        width: cellWidth,
        fontSize: type.small.size,
        color: ink.muted,
        family: MONO,
        charSpacing: 60,
        lineHeight: 1.4,
      }),
    );
  }

  return objects;
}

/**
 * Fiche produit.
 *
 * Un article isolé, présenté comme une page de magazine : grand visuel à
 * gauche, caractéristiques en colonne à droite, prix en gros caractères en bas,
 * mention en pied. Aucun texte ne pénètre dans le cadre de l'image.
 */
function productSheet(
  ctx: IssueContext,
  item: ProductItem,
  description: string,
  pageNumber: number,
  total: number,
): BuiltPage {
  const { grid, type, ink } = ctx;
  const objects: SceneObject[] = [...runningHead(ctx, "Fiche produit")];

  const titleLayout = estimateTextLayout({
    text: item.name,
    fontSize: type.chapter.size,
    width: span(grid, 9),
    fontFamily: SERIF,
    lineHeight: 1.05,
  });

  objects.push(
    textbox({
      text: "FICHE PRODUIT",
      left: grid.margin,
      top: line(grid, 3),
      width: span(grid, 6),
      fontSize: type.kicker.size,
      color: ink.accent,
      family: MONO,
      charSpacing: type.kicker.tracking,
      upper: true,
    }),
    textbox({
      text: item.name,
      left: grid.margin,
      top: line(grid, 4),
      width: span(grid, 9),
      fontSize: type.chapter.size,
      color: ink.ink,
      family: SERIF,
      weight: "bold",
      lineHeight: 1.05,
    }),
  );

  const imageTop = line(grid, 4) + titleLayout.height + Math.round(grid.baseline * 2);
  const imageHeight = Math.round(grid.height * 0.38);
  const specLeft = grid.margin + span(grid, 8) + grid.gutter;
  const specWidth = grid.contentWidth - span(grid, 8) - grid.gutter;

  objects.push(
    ...imageSlot(ctx, {
      left: grid.margin,
      top: imageTop,
      width: span(grid, 7),
      height: imageHeight,
      index: 1,
    }),
  );

  const specs = [
    ["Référence", item.reference],
    ["Matière", item.material],
    ["Disponibilité", "Sur commande"],
  ] as const;

  let specTop = imageTop;
  for (const [label, value] of specs) {
    objects.push(
      textbox({
        text: label,
        left: specLeft,
        top: Math.round(specTop),
        width: specWidth,
        fontSize: type.kicker.size,
        color: ink.muted,
        family: MONO,
        charSpacing: type.kicker.tracking,
        upper: true,
      }),
      textbox({
        text: value,
        left: specLeft,
        top: Math.round(specTop + grid.baseline * 1.1),
        width: specWidth,
        fontSize: type.body.size,
        color: ink.ink,
        family: SANS,
        lineHeight: 1.4,
      }),
    );
    specTop += grid.baseline * 4.2;
  }

  const descriptionLayout = estimateTextLayout({
    text: description,
    fontSize: type.small.size,
    width: specWidth,
    fontFamily: SANS,
    lineHeight: 1.55,
  });

  objects.push(
    rule({
      left: specLeft,
      top: Math.round(specTop - grid.baseline * 1.2),
      width: specWidth,
      height: 2,
      color: ink.accent,
    }),
    textbox({
      text: description,
      left: specLeft,
      top: Math.round(specTop),
      width: specWidth,
      fontSize: type.small.size,
      color: ink.muted,
      family: SANS,
      lineHeight: 1.55,
    }),
  );

  // Bandeau de prix : l'information commerciale principale, en gros caractères,
  // sous le visuel — là où l'œil descend naturellement.
  const priceTop = Math.round(grid.height * 0.68);
  const priceSize = Math.round(type.display.size * 0.62);

  objects.push(
    rule({ left: grid.margin, top: priceTop - grid.baseline * 2.2, width: grid.contentWidth, height: 2, color: ink.muted }),
    textbox({
      text: "PRIX UNITAIRE",
      left: grid.margin,
      top: priceTop - grid.baseline * 1.6,
      width: span(grid, 6),
      fontSize: type.kicker.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.kicker.tracking,
      upper: true,
    }),
    textbox({
      text: item.price,
      left: grid.margin,
      top: priceTop,
      width: span(grid, 6),
      fontSize: priceSize,
      color: ink.ink,
      family: SERIF,
      weight: "bold",
      lineHeight: 1,
      charSpacing: -8,
    }),
    textbox({
      text: "Dimensions, coloris et délais confirmés à la commande. Prix hors transport, taxes selon le pays de livraison.",
      left: specLeft,
      top: priceTop + Math.round(priceSize * 0.1),
      width: specWidth,
      fontSize: type.small.size,
      color: ink.muted,
      family: SANS,
      lineHeight: 1.55,
    }),
    ...footer(ctx, "Fiche produit", pageNumber, total),
  );

  return { name: `Fiche — ${item.name}`, role: "SPREAD", backgroundColor: ink.paper, objects };
}

export function buildCatalog(input: CatalogInput): BuiltPage[] {
  const grid = editorialGrid(input.geometry);
  const type = typeSystem(grid);
  const light = lightInk(input.palette);
  const dark = darkInk(input.palette);

  const ctx: IssueContext = {
    grid,
    type,
    ink: light,
    brand: input.brand,
    title: input.title,
    issue: "Collection",
    year: String(new Date().getFullYear()),
    geometry: input.geometry,
  };

  const sections = input.sections?.length ? input.sections : DEFAULT_SECTIONS;
  // couverture + sommaire + rayons + fiche + colophon
  const total = sections.length + 4;

  const gridPages: BuiltPage[] = [];
  let reference = 0;

  for (const [index, section] of sections.entries()) {
    const pageNumber = index + 3;
    const objects: SceneObject[] = [...runningHead(ctx, "Collection")];

    const headTop = line(grid, 3);
    const titleLayout = estimateTextLayout({
      text: section.title,
      fontSize: type.chapter.size,
      width: span(grid, 8),
      fontFamily: SERIF,
      lineHeight: 1.05,
    });

    objects.push(
      textbox({
        text: `RAYON ${String(index + 1).padStart(2, "0")}`,
        left: grid.margin,
        top: headTop,
        width: span(grid, 5),
        fontSize: type.kicker.size,
        color: light.accent,
        family: MONO,
        charSpacing: type.kicker.tracking,
        upper: true,
      }),
      textbox({
        text: section.title,
        left: grid.margin,
        top: headTop + grid.baseline * 1.2,
        width: span(grid, 8),
        fontSize: type.chapter.size,
        color: light.ink,
        family: SERIF,
        weight: "bold",
        lineHeight: 1.05,
      }),
      textbox({
        text: section.note,
        left: grid.margin,
        top: headTop + grid.baseline * 1.2 + titleLayout.height + grid.baseline * 0.9,
        width: span(grid, 7),
        fontSize: type.small.size,
        color: light.muted,
        family: SANS,
        lineHeight: 1.5,
      }),
    );

    const gridTop =
      headTop + grid.baseline * 1.2 + titleLayout.height + grid.baseline * 0.9 + grid.baseline * 4.4;

    objects.push(...productGrid(ctx, section, reference, gridTop));
    reference += section.items.length;

    objects.push(...footer(ctx, section.title, pageNumber, total));
    gridPages.push({ name: `Rayon — ${section.title}`, role: "CONTENT", backgroundColor: light.paper, objects });
  }

  const entries: ContentsEntry[] = sections.map((section, index) => ({
    number: index + 1,
    title: section.title,
    deck: section.note,
    page: index + 3,
  }));

  // couverture (1) + sommaire (2) + rayons, donc la fiche vient juste après
  const sheetPage = sections.length + 3;
  const first = sections[0]?.items[0];

  return [
    coverPage(
      { ...ctx, ink: dark },
      {
        title: input.title,
        deck: input.subtitle,
        categories: "COLLECTION · ÉDITION 2026",
        tagline: "Objets pour la maison",
      },
    ),
    contentsPage(ctx, entries, 2, total),
    ...gridPages,
    ...(first
      ? [
          productSheet(
            ctx,
            first,
            `Pièce de la collection, réalisée en ${first.material.toLowerCase()}. Chaque exemplaire est contrôlé avant expédition.`,
            sheetPage,
            total,
          ),
        ]
      : []),
    colophonPage(
      { ...ctx, ink: dark },
      {
        lines: [
          `${input.brand} — catalogue de collection.`,
          "Prix indicatifs hors transport, taxes selon le pays de livraison.",
          "Visuels d'emplacement : à remplacer par les photographies définitives.",
          "Conditions de commande, remises et délais à compléter avant diffusion.",
        ],
        contact: [input.brand, "Commandes professionnelles", input.subtitle],
      },
      total,
      total,
    ),
  ];
}

export { DEFAULT_SECTIONS as DEFAULT_CATALOG_SECTIONS };
export { productGrid, productSheet };
