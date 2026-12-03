/**
 * Briques de page — couverture, sommaire, colophon, repères de pied.
 *
 * Chaque brique reçoit la grille et le système typographique : elle ne décide
 * ni d'une taille ni d'une marge. C'est ce qui rend une édition cohérente même
 * quand le contenu change du tout au tout.
 */

import { type SceneObject, frame, rule, textbox, estimateTextLayout } from "../page-composition";
import type { PageGeometry } from "../page-composition";
import { type EditorialGrid, columnX, lastLine, line, span } from "./grid";
import { MONO, SANS, SERIF, type InkSet, type TypeSystem } from "./type-system";

export interface IssueContext {
  readonly grid: EditorialGrid;
  readonly type: TypeSystem;
  readonly ink: InkSet;
  readonly brand: string;
  readonly title: string;
  readonly issue: string;
  readonly year: string;
  readonly geometry: PageGeometry;
}

export interface BuiltPage {
  readonly name: string;
  readonly role: "COVER" | "INSIDE_COVER" | "CONTENT" | "SPREAD" | "BACK_COVER";
  readonly backgroundColor: string;
  readonly objects: SceneObject[];
  /**
   * Sommaire déclaré, en données et non en texte.
   * Le contrôle typographique compare cette table aux pages réelles : c'est la
   * seule façon de vérifier la pagination quel que soit le mode d'affichage
   * (compact ou détaillé) choisi pour tenir sur une page.
   */
  readonly toc?: readonly { title: string; page: number }[];
}

export interface ContentsEntry {
  readonly number: number;
  readonly title: string;
  readonly deck: string;
  readonly page: number;
}

/**
 * Repères de haut de page : marque à gauche, rubrique à droite, filet dessous.
 * Ils rendent la lecture « située » — on sait toujours où l'on est dans l'objet.
 */
export function runningHead(ctx: IssueContext, section: string): SceneObject[] {
  const { grid, type, ink } = ctx;
  return [
    textbox({
      text: ctx.brand,
      left: grid.margin,
      top: line(grid, 0),
      width: span(grid, 5),
      fontSize: type.kicker.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.kicker.tracking,
      upper: true,
    }),
    textbox({
      text: section,
      left: columnX(grid, 7),
      top: line(grid, 0),
      width: span(grid, 5),
      fontSize: type.kicker.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.kicker.tracking,
      align: "right",
      upper: true,
    }),
    rule({
      left: grid.margin,
      top: line(grid, 1) - Math.round(grid.baseline * 0.35),
      width: grid.contentWidth,
      height: 2,
      color: ink.muted,
    }),
  ];
}

/** Pied de page : la rubrique à gauche, le folio à droite, sur la même ligne. */
export function footer(ctx: IssueContext, section: string, pageNumber: number, total: number): SceneObject[] {
  const { grid, type, ink } = ctx;
  const top = lastLine(grid) - type.folio.size;

  return [
    rule({
      left: grid.margin,
      top: top - Math.round(grid.baseline * 0.9),
      width: grid.contentWidth,
      height: 2,
      color: ink.muted,
    }),
    textbox({
      text: section,
      left: grid.margin,
      top,
      width: span(grid, 6),
      fontSize: type.folio.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.folio.tracking,
      upper: true,
    }),
    textbox({
      text: `${String(pageNumber).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
      left: columnX(grid, 8),
      top,
      width: span(grid, 4),
      fontSize: type.folio.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.folio.tracking,
      align: "right",
      upper: true,
    }),
  ];
}

/**
 * Couverture.
 *
 * Registre d'affiche : un sur-titre minuscule, une masse typographique
 * énorme en bas de cadre, un vide assumé au-dessus. La composition géométrique
 * est déterministe (aucune image requise) et dérive du titre : deux couvertures
 * ne se ressemblent jamais exactement, mais restent dans le même système.
 */
export function coverPage(
  ctx: IssueContext,
  input: { title: string; deck: string; categories: string; tagline: string },
): BuiltPage {
  const { grid, type, ink } = ctx;
  const objects: SceneObject[] = [];

  objects.push(
    textbox({
      text: input.categories,
      left: grid.margin,
      top: line(grid, 0),
      width: span(grid, 8),
      fontSize: type.kicker.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.kicker.tracking,
      upper: true,
    }),
    textbox({
      text: input.tagline,
      left: columnX(grid, 9),
      top: line(grid, 0),
      width: span(grid, 3),
      fontSize: type.kicker.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.kicker.tracking,
      align: "right",
      upper: true,
    }),
  );

  // Masse géométrique : un bloc plein à droite, et un réseau de filets fins.
  const blockWidth = Math.round(grid.width * 0.20);
  objects.push(
    rule({
      left: grid.width - grid.margin - blockWidth,
      top: Math.round(grid.height * 0.16),
      width: blockWidth,
      height: Math.round(grid.height * 0.56),
      color: ink.accent,
    }),
  );

  for (let index = 0; index < 11; index += 1) {
    const y = Math.round(grid.height * 0.2) + index * Math.round(grid.height * 0.048);
    objects.push(
      rule({
        left: grid.margin + Math.round(grid.contentWidth * 0.06) + (index % 2) * Math.round(grid.contentWidth * 0.03),
        top: y,
        width: Math.round(grid.contentWidth * (0.42 - index * 0.012)),
        height: 2,
        color: ink.muted,
      }),
    );
  }

  const titleTop = Math.round(grid.height * 0.40);
  const titleWidth = span(grid, 11);
  const railTop = lastLine(grid) - type.folio.size - Math.round(grid.baseline * 2.6);

  // Le titre de couverture est la seule taille « libre » de l'édition : elle se
  // réduit jusqu'à ce que le bloc (titre + chapô + filet) tienne au-dessus du
  // rail de pied. Un titre de quatre lignes ne doit pas pousser la page à la
  // sortie — constaté sur les titres longs.
  const deckWidth = span(grid, 7);
  const deckLayoutPreview = estimateTextLayout({
    text: input.deck,
    fontSize: type.deck.size,
    width: deckWidth,
    fontFamily: SERIF,
    lineHeight: type.deck.lineHeight,
  });

  let displaySize = type.display.size;
  let titleLayout = estimateTextLayout({
    text: input.title,
    fontSize: displaySize,
    width: titleWidth,
    fontFamily: SERIF,
    lineHeight: type.display.lineHeight,
  });

  while (
    titleTop + titleLayout.height + Math.round(grid.baseline * 1.4) + deckLayoutPreview.height + Math.round(grid.baseline * 1.2) >
      railTop &&
    displaySize > grid.width * 0.045
  ) {
    displaySize = Math.round(displaySize * 0.94);
    titleLayout = estimateTextLayout({
      text: input.title,
      fontSize: displaySize,
      width: titleWidth,
      fontFamily: SERIF,
      lineHeight: type.display.lineHeight,
    });
  }

  objects.push(
    textbox({
      text: input.title,
      left: grid.margin,
      top: titleTop,
      width: titleWidth,
      fontSize: displaySize,
      color: ink.ink,
      family: SERIF,
      weight: "bold",
      lineHeight: type.display.lineHeight,
      charSpacing: type.display.tracking,
    }),
  );

  const deckTop = titleTop + titleLayout.height + Math.round(grid.baseline * 1.4);
  objects.push(
    textbox({
      text: input.deck,
      left: grid.margin,
      top: deckTop,
      width: deckWidth,
      fontSize: type.deck.size,
      color: ink.muted,
      family: SERIF,
      lineHeight: type.deck.lineHeight,
    }),
  );

  const deckLayout = deckLayoutPreview;

  objects.push(
    rule({
      left: grid.margin,
      top: deckTop + deckLayout.height + Math.round(grid.baseline * 1.2),
      width: grid.contentWidth,
      height: 2,
      color: ink.muted,
    }),
    textbox({
      text: `${ctx.brand} — ${ctx.issue} · ${ctx.year}`,
      left: grid.margin,
      top: lastLine(grid) - type.folio.size,
      width: span(grid, 9),
      fontSize: type.folio.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.folio.tracking,
      upper: true,
    }),
    textbox({
      text: "01",
      left: grid.width - grid.margin - span(grid, 2),
      top: lastLine(grid) - type.folio.size,
      width: span(grid, 2),
      fontSize: type.folio.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.folio.tracking,
      align: "right",
    }),
  );

  return { name: "Couverture", role: "COVER", backgroundColor: ink.paper, objects };
}

/**
 * Sommaire.
 *
 * Les numéros de page sont ceux du document fini : la pagination est calculée
 * avant, jamais devinée. Un sommaire qui ment est pire qu'une absence de
 * sommaire — c'est le premier endroit où un lecteur vérifie qu'on sait compter.
 */
export function contentsPage(
  ctx: IssueContext,
  entries: readonly ContentsEntry[],
  pageNumber: number,
  total: number,
): BuiltPage {
  const { grid, type, ink } = ctx;
  const objects: SceneObject[] = [...runningHead(ctx, "Sommaire")];

  const kickerTop = line(grid, 3);
  const titleTop = line(grid, 4);
  const titleWidth = span(grid, 10);

  objects.push(
    textbox({
      text: "SOMMAIRE",
      left: grid.margin,
      top: kickerTop,
      width: span(grid, 6),
      fontSize: type.kicker.size,
      color: ink.accent,
      family: MONO,
      charSpacing: type.kicker.tracking,
      upper: true,
    }),
    textbox({
      text: "Dans ce numéro",
      left: grid.margin,
      top: titleTop,
      width: titleWidth,
      fontSize: type.chapter.size,
      color: ink.ink,
      family: SERIF,
      weight: "bold",
      lineHeight: type.chapter.lineHeight,
      charSpacing: type.chapter.tracking,
    }),
  );

  const titleLayout = estimateTextLayout({
    text: "Dans ce numéro",
    fontSize: type.chapter.size,
    width: titleWidth,
    fontFamily: SERIF,
    lineHeight: type.chapter.lineHeight,
  });

  const start = titleTop + titleLayout.height + Math.round(grid.baseline * 1.8);
  const available = lastLine(grid) - Math.round(grid.baseline * 3.4) - start;
  const perColumn = Math.ceil(entries.length / 2);
  // Le pas s'adapte au nombre d'entrées : serré, il tient quinze lignes ; large,
  // il respire sur six. Ce qui est interdit, c'est de dépasser la page.
  const step = Math.min(grid.baseline * 4.2, available / Math.max(perColumn, 1));

  const titleWidthEntry = span(grid, 4) - grid.gutter;
  const entryLeftOffset = span(grid, 1) + grid.gutter;

  // La densité se décide en mesurant la plus haute entrée possible, pas en
  // comptant les lignes : un titre sur deux lignes et un chapô sur deux lignes
  // n'occupent pas la place d'un titre court.
  const tallestTitle = entries.reduce(
    (max, entry) =>
      Math.max(
        max,
        estimateTextLayout({
          text: entry.title,
          fontSize: type.heading.size,
          width: titleWidthEntry,
          fontFamily: SERIF,
          lineHeight: 1.2,
        }).height,
      ),
    0,
  );
  const tallestDeck = entries.reduce(
    (max, entry) =>
      Math.max(
        max,
        estimateTextLayout({
          text: `${entry.deck}  ·  p. ${String(entry.page).padStart(2, "0")}`,
          fontSize: type.small.size,
          width: titleWidthEntry,
          fontFamily: SANS,
          lineHeight: 1.45,
        }).height,
      ),
    0,
  );
  const needed = tallestTitle + Math.round(grid.baseline * 0.35) + tallestDeck + Math.round(grid.baseline * 0.55);
  const compact = needed > step;

  for (let column = 0; column < 2; column += 1) {
    const slice = entries.slice(column * perColumn, (column + 1) * perColumn);
    if (slice.length === 0) continue;

    const left = columnX(grid, column === 0 ? 0 : 6);
    let top = start;

    for (const entry of slice) {
      const entryTitleWidth = compact ? span(grid, 3) - grid.gutter : titleWidthEntry;
      const titleEntryLayout = estimateTextLayout({
        text: entry.title,
        fontSize: compact ? type.small.size * 1.25 : type.heading.size,
        width: entryTitleWidth,
        fontFamily: SERIF,
        lineHeight: 1.2,
      });

      objects.push(
        textbox({
          text: String(entry.number).padStart(2, "0"),
          left,
          top,
          width: span(grid, 1),
          fontSize: compact ? type.small.size * 1.25 : type.heading.size,
          color: ink.accent,
          family: SERIF,
          weight: "bold",
        }),
        textbox({
          text: entry.title,
          left: left + entryLeftOffset,
          top,
          width: entryTitleWidth,
          fontSize: compact ? type.small.size * 1.25 : type.heading.size,
          color: ink.ink,
          family: SERIF,
          weight: "bold",
          lineHeight: 1.2,
        }),
      );

      let entryHeight = titleEntryLayout.height;

      if (!compact) {
        const deckText = `${entry.deck}  ·  p. ${String(entry.page).padStart(2, "0")}`;
        const deckLayout = estimateTextLayout({
          text: deckText,
          fontSize: type.small.size,
          width: entryTitleWidth,
          fontFamily: SANS,
          lineHeight: 1.45,
        });
        objects.push(
          textbox({
            text: deckText,
            left: left + entryLeftOffset,
            top: top + titleEntryLayout.height + Math.round(grid.baseline * 0.35),
            width: entryTitleWidth,
            fontSize: type.small.size,
            color: ink.muted,
            family: SANS,
            lineHeight: 1.45,
          }),
        );
        entryHeight += Math.round(grid.baseline * 0.35) + deckLayout.height;
      } else {
        objects.push(
          textbox({
            text: `p. ${String(entry.page).padStart(2, "0")}`,
            left: left + span(grid, 4),
            top,
            width: span(grid, 1),
            fontSize: type.small.size,
            color: ink.muted,
            family: MONO,
            align: "right",
          }),
        );
      }

      objects.push(
        rule({
          left,
          top: top + entryHeight + Math.round(grid.baseline * 0.55),
          width: compact ? span(grid, 5) : span(grid, 5),
          height: 1,
          color: ink.muted,
        }),
      );

      top += step;
    }
  }

  objects.push(...footer(ctx, "Sommaire", pageNumber, total));
  return {
    name: "Sommaire",
    role: "CONTENT",
    backgroundColor: ink.paper,
    objects,
    toc: entries.map((entry) => ({ title: entry.title, page: entry.page })),
  };
}

/** Colophon : la page qui dit qui parle, et avec quels moyens. */
export function colophonPage(
  ctx: IssueContext,
  input: { lines: readonly string[]; contact: readonly string[] },
  pageNumber: number,
  total: number,
): BuiltPage {
  const { grid, type, ink } = ctx;
  const objects: SceneObject[] = [];
  const titleTop = Math.round(grid.height * 0.34);

  objects.push(
    textbox({
      text: "COLOPHON",
      left: grid.margin,
      top: titleTop - Math.round(grid.baseline * 2),
      width: span(grid, 6),
      fontSize: type.kicker.size,
      color: ink.accent,
      family: MONO,
      charSpacing: type.kicker.tracking,
      upper: true,
    }),
    textbox({
      text: ctx.brand,
      left: grid.margin,
      top: titleTop,
      width: span(grid, 6),
      fontSize: type.chapter.size,
      color: ink.ink,
      family: SERIF,
      weight: "bold",
      lineHeight: type.chapter.lineHeight,
      charSpacing: type.chapter.tracking,
    }),
  );

  const brandLayout = estimateTextLayout({
    text: ctx.brand,
    fontSize: type.chapter.size,
    width: span(grid, 6),
    fontFamily: SERIF,
    lineHeight: type.chapter.lineHeight,
  });

  let cursor = titleTop + brandLayout.height + Math.round(grid.baseline * 1.8);
  for (const entry of input.lines) {
    const layout = estimateTextLayout({
      text: entry,
      fontSize: type.small.size,
      width: span(grid, 6),
      fontFamily: SANS,
      lineHeight: 1.55,
    });
    objects.push(
      textbox({
        text: entry,
        left: grid.margin,
        top: cursor,
        width: span(grid, 6),
        fontSize: type.small.size,
        color: ink.muted,
        family: SANS,
        lineHeight: 1.55,
      }),
    );
    cursor += layout.height + Math.round(grid.baseline * 0.5);
  }

  let contactTop = titleTop;
  for (const entry of input.contact) {
    objects.push(
      textbox({
        text: entry,
        left: columnX(grid, 7),
        top: contactTop,
        width: span(grid, 5),
        fontSize: type.small.size,
        color: ink.muted,
        family: SANS,
        lineHeight: 1.55,
      }),
    );
    contactTop += Math.round(grid.baseline * 1.6);
  }

  objects.push(
    textbox({
      text: `${ctx.title} — ${ctx.issue} · ${ctx.year}`,
      left: grid.margin,
      top: lastLine(grid) - type.folio.size,
      width: span(grid, 8),
      fontSize: type.folio.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.folio.tracking,
      upper: true,
    }),
    textbox({
      text: `${String(pageNumber).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
      left: grid.width - grid.margin - span(grid, 2),
      top: lastLine(grid) - type.folio.size,
      width: span(grid, 2),
      fontSize: type.folio.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.folio.tracking,
      align: "right",
    }),
  );

  return { name: "Colophon", role: "BACK_COVER", backgroundColor: ink.paper, objects };
}

/** Cadre d'image vide, avec légende — un emplacement, pas un trou. */
export function imageSlot(
  ctx: IssueContext,
  opts: { left: number; top: number; width: number; height: number; caption: string; index: number },
): SceneObject[] {
  const { type, ink, grid } = ctx;
  return [
    frame({
      left: opts.left,
      top: opts.top,
      width: opts.width,
      height: opts.height,
      color: ink.muted,
      strokeWidth: 1,
      fill: "transparent",
    }),
    textbox({
      text: `VISUEL ${String(opts.index).padStart(2, "0")}`,
      left: opts.left + Math.round(grid.gutter * 0.6),
      top: opts.top + Math.round(grid.gutter * 0.6),
      width: opts.width - grid.gutter,
      fontSize: type.kicker.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.kicker.tracking,
      upper: true,
    }),
    textbox({
      text: opts.caption,
      left: opts.left,
      top: opts.top + opts.height + Math.round(grid.baseline * 0.4),
      width: opts.width,
      fontSize: type.small.size,
      color: ink.muted,
      family: SANS,
      lineHeight: 1.4,
    }),
  ];
}
