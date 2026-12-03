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
    // Le filet passe SOUS la ligne de repères : la hauteur du texte se mesure,
    // elle ne se suppose pas (un filet qui touche une capitale la barre).
    rule({
      left: grid.margin,
      top: line(grid, 1) + Math.round(grid.baseline * 0.25),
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
      top: top - Math.round(grid.baseline * 1.5),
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

  // Bande d'encre pleine hauteur sur le bord droit de coupe : elle donne à la
  // couverture un bord franc, et tout le texte s'arrête avant elle. Un titre qui
  // chevauche une masse pleine se lit comme un accident, pas comme un effet.
  const spineWidth = Math.round(grid.width * 0.115);
  const spineLeft = grid.width - spineWidth;
  const textRight = spineLeft - grid.gutter;
  const textWidth = textRight - grid.margin;

  objects.push(
    rule({ left: spineLeft, top: 0, width: spineWidth, height: grid.height, color: ink.accent }),
  );

  // Repères de tête : rubriques à gauche, signature à droite.
  objects.push(
    textbox({
      text: input.categories,
      left: grid.margin,
      top: line(grid, 0),
      width: Math.min(span(grid, 8), textWidth * 0.6),
      fontSize: type.kicker.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.kicker.tracking,
      upper: true,
    }),
    textbox({
      text: input.tagline,
      left: textRight - Math.min(span(grid, 3), textWidth * 0.34),
      top: line(grid, 0),
      width: Math.min(span(grid, 3), textWidth * 0.34),
      fontSize: type.kicker.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.kicker.tracking,
      align: "right",
      upper: true,
    }),
  );

  const titleTop = Math.round(grid.height * 0.46);
  const railTop = lastLine(grid) - type.folio.size - Math.round(grid.baseline * 2.6);

  // Échelle de filets : elle occupe le vide au-dessus du titre et s'arrête avant
  // lui. Des filets qui passent derrière un texte le barrent.
  const ladderTop = Math.round(grid.height * 0.15);
  const ladderBottom = titleTop - Math.round(grid.baseline * 2.4);
  const steps = 6;
  for (let index = 0; index < steps; index += 1) {
    const y = ladderTop + Math.round(((ladderBottom - ladderTop) / (steps - 1)) * index);
    objects.push(
      rule({
        left: grid.margin + (index % 2) * Math.round(grid.baseline * 1.1),
        top: y,
        width: Math.round(textWidth * (0.42 - index * 0.03)),
        height: 2,
        color: ink.muted,
      }),
    );
  }

  const titleWidth = Math.min(span(grid, 8), textWidth);
  const deckWidth = Math.min(span(grid, 6), textWidth);

  const deckLayout = estimateTextLayout({
    text: input.deck,
    fontSize: type.deck.size,
    width: deckWidth,
    fontFamily: SERIF,
    lineHeight: type.deck.lineHeight,
  });

  // Le chapô est ancré au-dessus du rail de pied, pas posé sous le titre. La
  // seule variable devient donc la taille du titre : elle se réduit jusqu'à
  // tenir dans l'espace qui reste. Une collision devient impossible, quelle que
  // soit la longueur du titre et la police réellement installée sur la machine.
  const deckTop = railTop - deckLayout.height - Math.round(grid.baseline * 0.4);

  // Le titre d'une couverture porte deux informations : la marque et le numéro.
  // Les composer à la même taille produit un tiret orphelin en début de ligne.
  // On les sépare explicitement — la marque en grand, le numéro un cran en
  // dessous — ce qui est la hiérarchie réelle d'une une de magazine.
  const [wordmark = input.title, ...rest] = input.title.split(" — ");
  const issueLine = rest.join(" — ");
  const issueSize = Math.round(type.display.size * 0.40);

  const issueLayout = issueLine
    ? estimateTextLayout({
        text: issueLine,
        fontSize: issueSize,
        width: titleWidth,
        fontFamily: SERIF,
        lineHeight: 1.05,
      })
    : { lines: 0, height: 0 };

  let displaySize = type.display.size;
  let titleLayout = estimateTextLayout({
    text: wordmark,
    fontSize: displaySize,
    width: titleWidth,
    fontFamily: SERIF,
    lineHeight: type.display.lineHeight,
  });

  while (
    titleTop + titleLayout.height + issueLayout.height + Math.round(grid.baseline * 1.4) > deckTop &&
    displaySize > grid.width * 0.045
  ) {
    displaySize = Math.round(displaySize * 0.94);
    titleLayout = estimateTextLayout({
      text: wordmark,
      fontSize: displaySize,
      width: titleWidth,
      fontFamily: SERIF,
      lineHeight: type.display.lineHeight,
    });
  }

  const issueTop = titleTop + titleLayout.height + Math.round(grid.baseline * 0.4);

  objects.push(
    textbox({
      text: wordmark,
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
    ...(issueLine
      ? [
          textbox({
            text: issueLine,
            left: grid.margin,
            top: issueTop,
            width: titleWidth,
            fontSize: issueSize,
            color: ink.accent,
            family: SERIF,
            weight: "normal",
            lineHeight: 1.05,
          }),
        ]
      : []),
    textbox({
      text: input.deck,
      left: grid.margin,
      top: Math.round(deckTop),
      width: deckWidth,
      fontSize: type.deck.size,
      color: ink.muted,
      family: SERIF,
      lineHeight: type.deck.lineHeight,
    }),
  );

  objects.push(
    rule({
      left: grid.margin,
      top: Math.round(deckTop + deckLayout.height + grid.baseline * 0.9),
      width: Math.round(textWidth * 0.24),
      height: 4,
      color: ink.accent,
    }),
    textbox({
      text: `${ctx.brand} — ${ctx.issue} · ${ctx.year}`,
      left: grid.margin,
      top: lastLine(grid) - type.folio.size,
      width: Math.min(span(grid, 8), textWidth * 0.7),
      fontSize: type.folio.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.folio.tracking,
      upper: true,
    }),
    textbox({
      text: "01",
      left: textRight - span(grid, 2),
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

  // Une colonne, et un pas calculé pour occuper la page : un sommaire à deux
  // colonnes laisse la moitié basse vide dès qu'il y a moins de quinze entrées.
  // La mesure de la colonne de lecture est celle du magazine, pas celle d'un
  // tableau.
  const listTop = titleTop + titleLayout.height + Math.round(grid.baseline * 2.2);
  const listWidth = span(grid, 8);
  const numberWidth = span(grid, 1);
  const entryLeft = grid.margin + numberWidth + grid.gutter;
  const titleWidthEntry = listWidth - numberWidth - grid.gutter;
  const available = lastLine(grid) - Math.round(grid.baseline * 3.4) - listTop;
  const step = Math.min(grid.baseline * 8, available / Math.max(entries.length, 1));

  // Moins d'entrées, plus de corps : c'est ainsi qu'un sommaire respire au lieu
  // de flotter. Le pas décide de la taille, la taille décide de la densité.
  const entrySize =
    step > grid.baseline * 6
      ? Math.round(type.heading.size * 1.35)
      : step > grid.baseline * 4.4
        ? Math.round(type.heading.size * 1.1)
        : type.heading.size;

  const tallestTitle = entries.reduce(
    (max, entry) =>
      Math.max(
        max,
        estimateTextLayout({
          text: entry.title,
          fontSize: entrySize,
          width: titleWidthEntry,
          fontFamily: SERIF,
          lineHeight: 1.18,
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
  const needed = tallestTitle + Math.round(grid.baseline * 0.4) + tallestDeck;
  const compact = needed + Math.round(grid.baseline * 0.9) > step;

  let top = listTop;
  for (const entry of entries) {
    const titleEntryLayout = estimateTextLayout({
      text: entry.title,
      fontSize: entrySize,
      width: titleWidthEntry,
      fontFamily: SERIF,
      lineHeight: 1.18,
    });

    objects.push(
      textbox({
        text: String(entry.number).padStart(2, "0"),
        left: grid.margin,
        top,
        width: numberWidth,
        fontSize: entrySize,
        color: ink.accent,
        family: SERIF,
        weight: "bold",
      }),
      textbox({
        text: entry.title,
        left: entryLeft,
        top,
        width: titleWidthEntry,
        fontSize: entrySize,
        color: ink.ink,
        family: SERIF,
        weight: "bold",
        lineHeight: 1.18,
      }),
    );

    let entryHeight = titleEntryLayout.height;

    if (!compact) {
      const deckText = `${entry.deck}  ·  p. ${String(entry.page).padStart(2, "0")}`;
      const deckLayout = estimateTextLayout({
        text: deckText,
        fontSize: type.small.size,
        width: titleWidthEntry,
        fontFamily: SANS,
        lineHeight: 1.45,
      });
      objects.push(
        textbox({
          text: deckText,
          left: entryLeft,
          top: top + titleEntryLayout.height + Math.round(grid.baseline * 0.4),
          width: titleWidthEntry,
          fontSize: type.small.size,
          color: ink.muted,
          family: SANS,
          lineHeight: 1.45,
        }),
      );
      entryHeight += Math.round(grid.baseline * 0.4) + deckLayout.height;
    } else {
      objects.push(
        textbox({
          text: `p. ${String(entry.page).padStart(2, "0")}`,
          left: grid.width - grid.margin - numberWidth,
          top,
          width: numberWidth,
          fontSize: type.small.size,
          color: ink.muted,
          family: MONO,
          align: "right",
        }),
      );
    }

    // Le filet est calé sur le pas, pas sur la hauteur de l'entrée : c'est ce
    // qui donne au sommaire son rythme régulier, quel que soit le nombre de
    // lignes de chaque titre.
    objects.push(
      rule({
        left: grid.margin,
        top: Math.min(top + step - Math.round(grid.baseline * 0.9), top + entryHeight + Math.round(grid.baseline * 6)),
        width: listWidth,
        height: 1,
        color: ink.muted,
      }),
    );

    top += step;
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
  opts: { left: number; top: number; width: number; height: number; caption?: string; index: number },
): SceneObject[] {
  const { type, ink, grid } = ctx;
  const tagHeight = Math.round(type.kicker.size * 1.2);
  const gap = Math.round(grid.baseline * 0.35);
  // `height` est la hauteur du BLOC (repère + cadre). Le repère est posé
  // au-dessus du cadre, jamais dedans : l'intérieur d'une image appartient à
  // l'image, un texte qui y traîne est un défaut visible sur tout document.
  const frameTop = opts.top + tagHeight + gap;
  const frameHeight = Math.max(40, opts.height - tagHeight - gap);

  return [
    textbox({
      text: `VISUEL ${String(opts.index).padStart(2, "0")}`,
      left: opts.left,
      top: opts.top,
      width: opts.width,
      fontSize: type.kicker.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.kicker.tracking,
      upper: true,
    }),
    frame({
      left: opts.left,
      top: frameTop,
      width: opts.width,
      height: frameHeight,
      color: ink.muted,
      strokeWidth: 1,
      fill: "transparent",
    }),
    ...(opts.caption
      ? [
          textbox({
            text: opts.caption,
            left: opts.left,
            top: frameTop + frameHeight + Math.round(grid.baseline * 0.45),
            width: opts.width,
            fontSize: type.small.size,
            color: ink.muted,
            family: SANS,
            lineHeight: 1.4,
          }),
        ]
      : []),
  ];
}
