/**
 * Carte (menu) — même grille, même système typographique que l'édition.
 *
 * Une carte n'est pas une liste : c'est une page composée. Trois règles :
 * le nom du plat porte la hiérarchie, le prix est aligné sur une colonne unique
 * à droite, et le filet sépare sans jamais toucher le texte. Un plat dont le
 * nom tient sur deux lignes décale le filet, pas le plat suivant.
 */

import { type SceneObject, estimateTextLayout, rule, textbox } from "../page-composition";
import type { Palette, PageGeometry } from "../page-composition";
import { type BuiltPage, type IssueContext, colophonPage, coverPage, footer, runningHead } from "./blocks";
import { editorialGrid, lastLine, line, span } from "./grid";
import { typeSystem, darkInk, lightInk, MONO, SANS, SERIF } from "./type-system";

export interface MenuItem {
  readonly name: string;
  readonly description: string;
  readonly price: string;
  readonly highlight?: "signature" | "vegetarien" | "nouveau";
}

export interface MenuSection {
  readonly title: string;
  readonly note: string;
  readonly items: readonly MenuItem[];
}

export interface MenuInput {
  readonly title: string;
  readonly geometry: PageGeometry;
  readonly brand: string;
  readonly subtitle: string;
  readonly palette: Palette;
  readonly sections?: readonly MenuSection[];
}

const TAGS: Record<string, string> = {
  signature: "SIGNATURE",
  vegetarien: "VÉGÉTARIEN",
  nouveau: "NOUVEAU",
};

const DEFAULT_SECTIONS: readonly MenuSection[] = [
  {
    title: "Pour commencer",
    note: "Servi de midi à quinze heures, du mardi au samedi.",
    items: [
      { name: "Velouté de saison", description: "Légumes du marché, huile de noisette, graines torréfiées.", price: "9 €", highlight: "vegetarien" },
      { name: "Tartare de dorade", description: "Agrumes, fenouil croquant, coriandre fraîche.", price: "14 €" },
      { name: "Œuf parfait", description: "Crème de champignons, pain grillé au levain.", price: "11 €", highlight: "signature" },
      { name: "Planche à partager", description: "Charcuterie fine, fromages affinés, condiments maison.", price: "18 €" },
    ],
  },
  {
    title: "Les plats",
    note: "Les cuissons sont à point sauf indication contraire.",
    items: [
      { name: "Risotto de courge", description: "Riz carnaroli, parmesan affiné vingt-quatre mois, sauge frite.", price: "22 €", highlight: "vegetarien" },
      { name: "Bar de ligne", description: "Beurre blanc citronné, légumes de saison rôtis.", price: "29 €", highlight: "signature" },
      { name: "Poularde fermière", description: "Jus corsé, pommes fondantes, salade croquante.", price: "26 €" },
      { name: "Pièce du boucher", description: "Cuisson lente, sauce au poivre de Timut, frites fraîches.", price: "31 €" },
      { name: "Curry de légumes anciens", description: "Lait de coco, riz basmati, herbes fraîches.", price: "21 €", highlight: "nouveau" },
    ],
  },
  {
    title: "Pour finir",
    note: "Tous nos desserts sont préparés sur place.",
    items: [
      { name: "Tarte au chocolat", description: "Chocolat noir soixante-dix pour cent, fleur de sel.", price: "10 €" },
      { name: "Sorbet du jour", description: "Fruits de saison, sans sucre ajouté.", price: "8 €", highlight: "vegetarien" },
      { name: "Baba au rhum", description: "Sirop vanillé, crème fouettée légère.", price: "11 €", highlight: "signature" },
    ],
  },
];

/**
 * Rangée de plat : nom et prix sur la même ligne de base, description dessous,
 * filet calé sous la description. Rien ne se superpose, y compris quand le nom
 * passe sur deux lignes — c'est la hauteur mesurée qui décide.
 */
function dishRow(
  ctx: IssueContext,
  item: MenuItem,
  top: number,
): { objects: SceneObject[]; height: number } {
  const { grid, type, ink } = ctx;
  const priceWidth = span(grid, 2);
  const nameWidth = grid.contentWidth - priceWidth - grid.gutter * 2;
  const objects: SceneObject[] = [];

  const nameLayout = estimateTextLayout({
    text: item.name,
    fontSize: type.heading.size,
    width: nameWidth,
    fontFamily: SERIF,
    lineHeight: 1.18,
  });

  objects.push(
    textbox({
      text: item.name,
      left: grid.margin,
      top: Math.round(top),
      width: nameWidth,
      fontSize: type.heading.size,
      color: ink.ink,
      family: SERIF,
      weight: "bold",
      lineHeight: 1.18,
    }),
    textbox({
      text: item.price,
      left: grid.width - grid.margin - priceWidth,
      top: Math.round(top + type.heading.size * 0.12),
      width: priceWidth,
      fontSize: type.heading.size,
      color: ink.ink,
      family: SERIF,
      align: "right",
    }),
  );

  let cursor = top + nameLayout.height + Math.round(grid.baseline * 0.45);

  const descriptionText = item.description;
  if (descriptionText) {
    const descriptionLayout = estimateTextLayout({
      text: descriptionText,
      fontSize: type.small.size,
      width: nameWidth,
      fontFamily: SANS,
      lineHeight: 1.5,
    });
    objects.push(
      textbox({
        text: descriptionText,
        left: grid.margin,
        top: Math.round(cursor),
        width: nameWidth,
        fontSize: type.small.size,
        color: ink.muted,
        family: SANS,
        lineHeight: 1.5,
      }),
    );
    cursor += descriptionLayout.height;
  }

  if (item.highlight) {
    const tag = TAGS[item.highlight] ?? "";
    objects.push(
      textbox({
        text: tag,
        left: grid.margin,
        top: Math.round(cursor + grid.baseline * 0.35),
        width: span(grid, 2),
        fontSize: type.kicker.size,
        color: ink.accent,
        family: MONO,
        charSpacing: type.kicker.tracking,
        upper: true,
      }),
    );
    cursor += grid.baseline * 1.4;
  }

  const ruleTop = cursor + grid.baseline * 0.6;
  objects.push(rule({ left: grid.margin, top: Math.round(ruleTop), width: grid.contentWidth, height: 1, color: ink.muted }));

  return { objects, height: ruleTop + grid.baseline * 1.6 - top };
}

export function buildMenu(input: MenuInput): BuiltPage[] {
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
    issue: "Carte",
    year: String(new Date().getFullYear()),
    geometry: input.geometry,
  };

  const sections = input.sections?.length ? input.sections : DEFAULT_SECTIONS;

  // La carte se répartit en pages successives : on remplit jusqu'à la ligne
  // limite, puis on ouvre une page. Aucun plat n'est coupé, aucune page n'est
  // à moitié vide par accident.
  const pages: SceneObject[][] = [];
  let current: SceneObject[] = runningHead(ctx, "La carte");
  let cursor = line(grid, 3);
  const limit = lastLine(grid) - grid.baseline * 4;
  let sectionIndex = 0;

  const openPage = () => {
    pages.push(current);
    current = runningHead(ctx, "La carte");
    cursor = line(grid, 3);
  };

  for (const section of sections) {
    const headingLayout = estimateTextLayout({
      text: section.title,
      fontSize: type.chapter.size * 0.78,
      width: span(grid, 8),
      fontFamily: SERIF,
      lineHeight: 1.1,
    });
    const noteLayout = estimateTextLayout({
      text: section.note,
      fontSize: type.small.size,
      width: span(grid, 8),
      fontFamily: SANS,
      lineHeight: 1.5,
    });
    const blockHeight = headingLayout.height + noteLayout.height + grid.baseline * 3;

    if (cursor + blockHeight > limit && current.length > 0) openPage();

    current.push(
      textbox({
        text: String(sectionIndex + 1).padStart(2, "0"),
        left: grid.margin,
        top: Math.round(cursor - grid.baseline * 0.2),
        width: span(grid, 1),
        fontSize: type.kicker.size,
        color: light.accent,
        family: MONO,
        charSpacing: type.kicker.tracking,
      }),
      textbox({
        text: section.title,
        left: grid.margin + span(grid, 1) + grid.gutter,
        top: Math.round(cursor - grid.baseline * 0.9),
        width: span(grid, 7),
        fontSize: Math.round(type.chapter.size * 0.78),
        color: light.ink,
        family: SERIF,
        weight: "bold",
        lineHeight: 1.1,
      }),
      textbox({
        text: section.note,
        left: grid.margin + span(grid, 1) + grid.gutter,
        top: Math.round(cursor - grid.baseline * 0.9 + headingLayout.height + grid.baseline * 0.4),
        width: span(grid, 7),
        fontSize: type.small.size,
        color: light.muted,
        family: SANS,
        lineHeight: 1.5,
      }),
    );
    cursor += blockHeight;

    for (const item of section.items) {
      const row = dishRow(ctx, item, cursor);
      if (cursor + row.height > limit && current.length > 0) {
        openPage();
        const retry = dishRow(ctx, item, cursor);
        current.push(...retry.objects);
        cursor += retry.height;
        continue;
      }
      current.push(...row.objects);
      cursor += row.height;
    }

    cursor += grid.baseline * 1.2;
    sectionIndex += 1;
  }
  pages.push(current);

  const total = pages.length + 2;
  const built: BuiltPage[] = [
    coverPage(
      { ...ctx, ink: dark },
      {
        title: input.title,
        deck: input.subtitle,
        categories: "ENTRÉES · PLATS · DESSERTS",
        tagline: "Cuisine de saison, service continu",
      },
    ),
    ...pages.map((objects, index) => ({
      name: index === 0 ? "La carte" : `La carte (${index + 1})`,
      role: "CONTENT" as const,
      backgroundColor: light.paper,
      objects: [...objects, ...footer(ctx, "La carte", index + 2, total)],
    })),
    colophonPage(
      { ...ctx, ink: dark },
      {
        lines: [
          `${input.brand} — carte de saison.`,
          "Prix nets, service compris. Allergènes sur demande.",
          "Les plats sont préparés sur place à partir de produits frais.",
          "Mentions légales et allergènes à compléter avant impression.",
        ],
        contact: [input.brand, "Réservations", input.subtitle],
      },
      total,
      total,
    ),
  ];

  return built;
}

export { DEFAULT_SECTIONS as DEFAULT_MENU_SECTIONS };
export { dishRow };
