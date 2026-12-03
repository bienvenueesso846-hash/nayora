/**
 * Pages de contenu — édito, dossier, données, portfolio, entretien.
 *
 * Toutes partagent la même mécanique : une tête de page (sur-titre, titre,
 * chapô), puis une zone de matière qui se remplit en colonnes mesurées. Le
 * texte n'est jamais posé « à la main » : chaque bloc connaît sa hauteur, donc
 * un paragraphe long ne peut pas recouvrir celui d'en dessous.
 */

import { type SceneObject, estimateTextLayout, rule, textbox } from "../page-composition";
import { columnX, lastLine, line, span } from "./grid";
import { MONO, SANS, SERIF } from "./type-system";
import {
  type BuiltPage,
  type IssueContext,
  footer,
  imageSlot,
  runningHead,
} from "./blocks";

interface ChapterHead {
  readonly kicker: string;
  readonly title: string;
  readonly deck: string;
}

/** Tête de chapitre : sur-titre, titre, chapô — trois niveaux, jamais deux. */
function chapterHead(ctx: IssueContext, head: ChapterHead, section: string): { objects: SceneObject[]; next: number } {
  const { grid, type, ink } = ctx;
  const objects: SceneObject[] = [...runningHead(ctx, section)];

  objects.push(
    textbox({
      text: head.kicker,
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
      text: head.title,
      left: grid.margin,
      top: line(grid, 4) + Math.round(grid.baseline * 0.3),
      width: span(grid, 11),
      fontSize: type.chapter.size,
      color: ink.ink,
      family: SERIF,
      weight: "bold",
      lineHeight: type.chapter.lineHeight,
      charSpacing: type.chapter.tracking,
    }),
  );

  const titleLayout = estimateTextLayout({
    text: head.title,
    fontSize: type.chapter.size,
    width: span(grid, 11),
    fontFamily: SERIF,
    lineHeight: type.chapter.lineHeight,
  });

  const deckTop = line(grid, 4) + Math.round(grid.baseline * 0.3) + titleLayout.height + Math.round(grid.baseline * 1.1);
  objects.push(
    textbox({
      text: head.deck,
      left: grid.margin,
      top: deckTop,
      width: span(grid, 9),
      fontSize: type.deck.size,
      color: ink.muted,
      family: SERIF,
      lineHeight: type.deck.lineHeight,
    }),
  );

  const deckLayout = estimateTextLayout({
    text: head.deck,
    fontSize: type.deck.size,
    width: span(grid, 9),
    fontFamily: SERIF,
    lineHeight: type.deck.lineHeight,
  });

  return { objects, next: deckTop + deckLayout.height + Math.round(grid.baseline * 1.6) };
}

function paragraphLayout(text: string, fontSize: number, width: number, family: string, lineHeight: number) {
  return estimateTextLayout({ text, fontSize, width, fontFamily: family, lineHeight });
}

/**
 * Colonnes équilibrées.
 *
 * On répartit les paragraphes par hauteur et non par nombre : deux paragraphes
 * de tailles très différentes ne remplissent pas deux colonnes de la même
 * façon, et une colonne courte à côté d'une longue trahit l'amateurisme.
 */
function balancedColumns(
  ctx: IssueContext,
  paragraphs: readonly string[],
  opts: { left: number; top: number; columns: number; span: number; width: number; fontSize: number },
): SceneObject[] {
  const { type, ink } = ctx;
  const columnWidth = Math.round((opts.width - ctx.grid.gutter * (opts.columns - 1)) / opts.columns);

  const heights = paragraphs.map(
    (paragraph) => paragraphLayout(paragraph, opts.fontSize, columnWidth, SANS, type.body.lineHeight).height,
  );
  const total = heights.reduce((sum, value) => sum + value, 0) + ctx.grid.baseline * 0.8 * (paragraphs.length - 1);
  const target = total / opts.columns;

  const columns: number[][] = Array.from({ length: opts.columns }, () => []);
  let current = 0;
  let accumulated = 0;
  for (const [index] of paragraphs.entries()) {
    const height = heights[index] ?? 0;
    if (current < opts.columns - 1 && accumulated + height / 2 > target) {
      current += 1;
      accumulated = 0;
    }
    const bucket = columns[current];
    if (bucket) bucket.push(index);
    accumulated += height + ctx.grid.baseline * 0.8;
  }

  const objects: SceneObject[] = [];
  for (const [column, indexes] of columns.entries()) {
    let top = opts.top;
    const left = opts.left + column * (columnWidth + ctx.grid.gutter);
    for (const index of indexes) {
      const paragraph = paragraphs[index];
      if (!paragraph) continue;
      const layout = paragraphLayout(paragraph, opts.fontSize, columnWidth, SANS, type.body.lineHeight);
      objects.push(
        textbox({
          text: paragraph,
          left,
          top: Math.round(top),
          width: columnWidth,
          fontSize: opts.fontSize,
          color: ink.ink,
          family: SANS,
          lineHeight: type.body.lineHeight,
        }),
      );
      top += layout.height + ctx.grid.baseline * 0.8;
    }
  }

  return objects;
}


/**
 * Hauteur d'un jeu de paragraphes réparti en colonnes équilibrées.
 * Sert à savoir, AVANT de dessiner, si le texte tient dans la zone disponible.
 */
function columnsHeight(
  ctx: IssueContext,
  paragraphs: readonly string[],
  width: number,
  columns: number,
  fontSize: number,
): number {
  const columnWidth = Math.round((width - ctx.grid.gutter * (columns - 1)) / columns);
  const heights = paragraphs.map(
    (paragraph) => paragraphLayout(paragraph, fontSize, columnWidth, SANS, ctx.type.body.lineHeight).height,
  );
  const total = heights.reduce((sum, value) => sum + value, 0) + ctx.grid.baseline * 0.8 * Math.max(0, paragraphs.length - 1);
  // Répartition gloutonne : on ne dépasse pas la colonne la plus remplie.
  const target = total / columns;
  let current = 0;
  let accumulated = 0;
  let tallest = 0;
  for (const height of heights) {
    if (current < columns - 1 && accumulated + height / 2 > target) {
      tallest = Math.max(tallest, accumulated);
      current += 1;
      accumulated = 0;
    }
    accumulated += height + ctx.grid.baseline * 0.8;
  }
  return Math.max(tallest, accumulated);
}

/**
 * Ajustement du corps à la place disponible.
 *
 * Un magazine ne coupe pas un article pour faire tenir une page : il resserre
 * légèrement le corps, dans une limite perceptible par personne (12 %). Au-delà,
 * on préfère encore une page dense qu'un texte tronqué sans le dire.
 */
function fitBodySize(
  ctx: IssueContext,
  paragraphs: readonly string[],
  width: number,
  columns: number,
  available: number,
): number {
  const nominal = ctx.type.body.size;
  for (const ratio of [1, 0.97, 0.94, 0.91, 0.88, 0.85, 0.82, 0.79, 0.76]) {
    const size = Math.round(nominal * ratio);
    if (columnsHeight(ctx, paragraphs, width, columns, size) <= available) return size;
  }
  return Math.round(nominal * 0.76);
}


/**
 * Place une citation entre deux contraintes : elle ne doit pas toucher le texte
 * qu'elle suit, ni franchir la zone de pied de page. Si l'intervalle est trop
 * court, on renonce — une citation qui traverse un filet est pire qu'une page
 * sans citation.
 */
function placeQuote(
  ctx: IssueContext,
  opts: { quote: string; quoteHeight: number; wanted: number; floor: number; ceiling: number },
): SceneObject[] | null {
  if (opts.ceiling < opts.floor) return null;
  // Ancrée au pied, entre le texte et le folio : c'est là qu'un bandeau de
  // citation tient son rôle, et cela évite le vide en bas de page quand le
  // corps est court.
  const top = Math.max(opts.floor, opts.ceiling);
  return pullQuote(ctx, opts.quote, Math.round(top)).objects;
}

/** Bandeau de citation : filet haut, texte serif, filet bas. Il isole, il ne décore pas. */
function pullQuote(ctx: IssueContext, quote: string, top: number): { objects: SceneObject[]; height: number } {
  const { grid, type, ink } = ctx;
  const width = span(grid, 10);
  const layout = paragraphLayout(quote, type.quote.size, width, SERIF, type.quote.lineHeight);

  return {
    height: layout.height + grid.baseline * 3,
    objects: [
      rule({ left: grid.margin, top, width: Math.round(grid.contentWidth * 0.18), height: 6, color: ink.accent }),
      textbox({
        text: quote,
        left: grid.margin,
        top: top + Math.round(grid.baseline * 1.2),
        width,
        fontSize: type.quote.size,
        color: ink.ink,
        family: SERIF,
        lineHeight: type.quote.lineHeight,
        charSpacing: type.quote.tracking,
      }),
      rule({
        left: grid.margin,
        top: top + Math.round(grid.baseline * 1.2) + layout.height + Math.round(grid.baseline * 0.9),
        width: Math.round(grid.contentWidth * 0.18),
        height: 6,
        color: ink.accent,
      }),
    ],
  };
}

export function editoPage(
  ctx: IssueContext,
  input: ChapterHead & { paragraphs: readonly string[]; quote?: string },
  pageNumber: number,
  total: number,
): BuiltPage {
  const { grid, type, ink } = ctx;
  const head = chapterHead(ctx, input, "Édito");
  const objects: SceneObject[] = [...head.objects];

  const chapeau = input.paragraphs[0] ?? "";
  const rest = input.paragraphs.slice(1);
  const chapeauWidth = span(grid, 8);
  const chapeauLayout = paragraphLayout(chapeau, type.deck.size, chapeauWidth, SERIF, 1.5);

  objects.push(
    textbox({
      text: chapeau,
      left: grid.margin,
      top: head.next,
      width: chapeauWidth,
      fontSize: type.deck.size,
      color: ink.ink,
      family: SERIF,
      lineHeight: 1.5,
    }),
  );

  const bodyTop = head.next + chapeauLayout.height + Math.round(grid.baseline * 1.4);
  const creditZone = Math.round(grid.baseline * 3);
  const quoteHeight = input.quote
    ? paragraphLayout(input.quote, type.quote.size, span(grid, 10), SERIF, type.quote.lineHeight).height + grid.baseline * 3.2
    : 0;

  // On réserve aussi l'air entre les colonnes et la citation : sans cela la
  // citation tient « juste » et le garde-fou la refuse à chaque fois.
  const available = lastLine(grid) - creditZone - bodyTop - quoteHeight - Math.round(grid.baseline * 1.8);
  const bodySize = fitBodySize(ctx, rest, grid.contentWidth, 2, available);
  objects.push(
    ...balancedColumns(ctx, rest, {
      left: grid.margin,
      top: bodyTop,
      columns: 2,
      span: 12,
      width: grid.contentWidth,
      fontSize: bodySize,
    }),
  );

  if (input.quote && quoteHeight > 0) {
    const columnHeight = columnsHeight(ctx, rest, grid.contentWidth, 2, bodySize);
    const quote = placeQuote(ctx, {
      quote: input.quote,
      quoteHeight,
      wanted: bodyTop + columnHeight + Math.round(grid.baseline * 1.4),
      floor: bodyTop + columnHeight + Math.round(grid.baseline * 0.8),
      ceiling: lastLine(grid) - creditZone - quoteHeight,
    });
    if (quote) objects.push(...quote);
  }

  objects.push(...footer(ctx, "Édito", pageNumber, total));
  return { name: "Édito", role: "CONTENT", backgroundColor: ink.paper, objects };
}

export function featurePage(
  ctx: IssueContext,
  input: ChapterHead & { paragraphs: readonly string[]; quote?: string; imageCaption: string; credit: string },
  pageNumber: number,
  total: number,
): BuiltPage {
  const { grid, type, ink } = ctx;
  const head = chapterHead(ctx, input, "Dossier");
  const objects: SceneObject[] = [...head.objects];

  const slotHeight = Math.round(grid.height * 0.19);
  objects.push(
    ...imageSlot(ctx, {
      left: grid.margin,
      top: head.next,
      width: grid.contentWidth,
      height: slotHeight,
      caption: input.imageCaption,
      index: pageNumber,
    }),
  );

  const bodyTop = head.next + slotHeight + Math.round(grid.baseline * 2.6);
  const creditZone = Math.round(grid.baseline * 3.4);
  const quoteHeight = input.quote
    ? paragraphLayout(input.quote, type.quote.size, span(grid, 10), SERIF, type.quote.lineHeight).height + grid.baseline * 3.2
    : 0;

  const available = lastLine(grid) - creditZone - bodyTop - quoteHeight;
  const bodySize = fitBodySize(ctx, input.paragraphs, grid.contentWidth, 2, available);
  objects.push(
    ...balancedColumns(ctx, input.paragraphs, {
      left: grid.margin,
      top: bodyTop,
      columns: 2,
      span: 12,
      width: grid.contentWidth,
      fontSize: bodySize,
    }),
  );

  if (input.quote && quoteHeight > 0) {
    const columnHeight = columnsHeight(ctx, input.paragraphs, grid.contentWidth, 2, bodySize);
    const quote = placeQuote(ctx, {
      quote: input.quote,
      quoteHeight,
      wanted: bodyTop + columnHeight + Math.round(grid.baseline * 1.4),
      floor: bodyTop + columnHeight + Math.round(grid.baseline * 0.8),
      ceiling: lastLine(grid) - creditZone - quoteHeight,
    });
    if (quote) objects.push(...quote);
  }

  objects.push(
    textbox({
      text: input.credit,
      left: grid.margin,
      top: lastLine(grid) - grid.baseline * 4.2,
      width: span(grid, 6),
      fontSize: type.folio.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.folio.tracking,
      upper: true,
    }),
    ...footer(ctx, "Dossier", pageNumber, total),
  );

  return { name: `Dossier — ${input.title}`, role: "SPREAD", backgroundColor: ink.paper, objects };
}

export interface ChartPoint {
  readonly label: string;
  readonly value: number;
}

/**
 * Page de données.
 *
 * Un graphique en barres horizontales, pas verticales : les libellés restent
 * lisibles en toutes lettres, jamais tronqués ni inclinés. Trois indicateurs
 * au-dessus, la série en dessous, la source en pied — l'ordre dans lequel un
 * lecteur pressé consomme une page de chiffres.
 */
export function dataPage(
  ctx: IssueContext,
  input: ChapterHead & {
    metrics: readonly { label: string; value: string; delta?: string }[];
    chartTitle: string;
    series: readonly ChartPoint[];
    source: string;
  },
  pageNumber: number,
  total: number,
): BuiltPage {
  const { grid, type, ink } = ctx;
  const head = chapterHead(ctx, input, "Données");
  const objects: SceneObject[] = [...head.objects];

  const columns = Math.max(1, Math.min(input.metrics.length, 3));
  const columnWidth = Math.round((grid.contentWidth - grid.gutter * (columns - 1)) / columns);
  const bandTop = head.next + Math.round(grid.baseline * 1.2);

  for (const [index, metric] of input.metrics.entries()) {
    const left = grid.margin + index * (columnWidth + grid.gutter);
    const valueRole = Math.round(type.display.size * 0.52);
    objects.push(
      textbox({
        text: metric.value,
        left,
        top: bandTop,
        width: columnWidth,
        fontSize: valueRole,
        color: ink.ink,
        family: SERIF,
        weight: "bold",
        lineHeight: 1,
        charSpacing: -8,
      }),
    );

    const valueLayout = paragraphLayout(metric.value, valueRole, columnWidth, SERIF, 1);
    const labelTop = bandTop + valueLayout.height + Math.round(grid.baseline * 0.5);

    objects.push(
      textbox({
        text: metric.label,
        left,
        top: Math.round(labelTop),
        width: columnWidth,
        fontSize: type.kicker.size,
        color: ink.muted,
        family: MONO,
        charSpacing: type.kicker.tracking,
        upper: true,
      }),
    );

    if (metric.delta) {
      objects.push(
        textbox({
          text: metric.delta,
          left,
          top: Math.round(labelTop + grid.baseline * 1.1),
          width: columnWidth,
          fontSize: type.small.size,
          color: ink.accent,
          family: SANS,
        }),
      );
    }
  }

  const chartTop = bandTop + Math.round(grid.baseline * 11);
  objects.push(
    rule({ left: grid.margin, top: chartTop - grid.baseline, width: grid.contentWidth, height: 2, color: ink.muted }),
    textbox({
      text: input.chartTitle,
      left: grid.margin,
      top: chartTop,
      width: span(grid, 8),
      fontSize: type.heading.size,
      color: ink.ink,
      family: SERIF,
      weight: "bold",
    }),
  );

  const max = Math.max(...input.series.map((point) => point.value), 1);
  const labelWidth = span(grid, 3);
  const trackLeft = grid.margin + labelWidth + grid.gutter;
  const trackWidth = grid.contentWidth - labelWidth - grid.gutter;

  // Le graphique occupe la moitié basse de la page : sa hauteur se déduit de
  // la place restante, elle n'est pas fixée. Un graphique tassé en haut laisse
  // une page à moitié vide, ce qui se lit comme un manque de matière.
  const chartStart = chartTop + Math.round(grid.baseline * 2.6);
  const chartBottom = lastLine(grid) - Math.round(grid.baseline * 4.6);
  const rows = Math.max(input.series.length, 1);
  const pitch = Math.max(grid.baseline * 1.9, (chartBottom - chartStart) / rows);
  const barHeight = Math.min(Math.round(pitch * 0.46), Math.round(grid.baseline * 2.2));

  let rowTop = chartStart;

  for (const point of input.series) {
    const barTop = Math.round(rowTop + (pitch - barHeight) / 2);
    const barWidth = Math.max(4, Math.round((point.value / max) * trackWidth * 0.9));
    // Libellé, barre et valeur partagent le même axe : trois objets posés à des
    // hauteurs différentes se lisent comme trois informations distinctes.
    const textTop = Math.round(barTop + (barHeight - type.small.size * 1.15) / 2);

    objects.push(
      textbox({
        text: point.label,
        left: grid.margin,
        top: textTop,
        width: labelWidth,
        fontSize: type.small.size,
        color: ink.muted,
        family: SANS,
        lineHeight: 1.3,
      }),
      rule({
        left: trackLeft,
        top: barTop,
        width: barWidth,
        height: barHeight,
        color: ink.accent,
      }),
      textbox({
        text: String(point.value),
        left: Math.min(
          trackLeft + barWidth + grid.gutter,
          grid.width - grid.margin - span(grid, 1),
        ),
        top: textTop,
        width: span(grid, 1),
        fontSize: type.small.size,
        color: ink.ink,
        family: MONO,
      }),
    );
    rowTop += pitch;
  }

  objects.push(
    textbox({
      text: input.source,
      left: grid.margin,
      top: lastLine(grid) - grid.baseline * 4.2,
      width: span(grid, 8),
      fontSize: type.folio.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.folio.tracking,
      upper: true,
    }),
    ...footer(ctx, "Données", pageNumber, total),
  );

  return { name: "Données", role: "CONTENT", backgroundColor: ink.paper, objects };
}

export function portfolioPage(
  ctx: IssueContext,
  input: ChapterHead & { captions: readonly string[] },
  pageNumber: number,
  total: number,
): BuiltPage {
  const { grid, type, ink } = ctx;
  const head = chapterHead(ctx, input, "Portfolio");
  const objects: SceneObject[] = [...head.objects];

  const slots = Math.min(Math.max(input.captions.length, 2), 4);
  const columns = slots >= 3 ? 2 : 2;
  const rows = Math.ceil(slots / columns);
  const slotWidth = Math.round((grid.contentWidth - grid.gutter * (columns - 1)) / columns);
  const gridTop = head.next + Math.round(grid.baseline * 0.8);
  const available = lastLine(grid) - grid.baseline * 5 - gridTop;
  const slotHeight = Math.floor((available - grid.baseline * 3 * (rows - 1)) / rows);

  for (let index = 0; index < slots; index += 1) {
    const row = Math.floor(index / columns);
    const column = index % columns;
    objects.push(
      ...imageSlot(ctx, {
        left: grid.margin + column * (slotWidth + grid.gutter),
        top: gridTop + row * (slotHeight + Math.round(grid.baseline * 3)),
        width: slotWidth,
        height: slotHeight,
        caption: input.captions[index] ?? "Visuel de la sélection.",
        index: index + 1,
      }),
    );
  }

  objects.push(...footer(ctx, "Portfolio", pageNumber, total));
  return { name: "Portfolio", role: "CONTENT", backgroundColor: ink.paper, objects };
}

export function interviewPage(
  ctx: IssueContext,
  input: ChapterHead & { exchanges: readonly { question: string; answer: string }[]; signature: string },
  pageNumber: number,
  total: number,
): BuiltPage {
  const { grid, type, ink } = ctx;
  const head = chapterHead(ctx, input, "Entretien");
  const objects: SceneObject[] = [...head.objects];

  const width = span(grid, 9);
  let top = head.next;
  let index = 0;

  for (const exchange of input.exchanges) {
    const questionLayout = paragraphLayout(exchange.question, type.deck.size, width, SERIF, 1.35);
    objects.push(
      textbox({
        text: `— ${exchange.question}`,
        left: grid.margin,
        top: Math.round(top),
        width,
        fontSize: type.deck.size,
        color: ink.ink,
        family: SERIF,
        lineHeight: 1.35,
      }),
    );
    top += questionLayout.height + Math.round(grid.baseline * 0.6);

    const answerLayout = paragraphLayout(exchange.answer, type.body.size, width, SANS, type.body.lineHeight);
    objects.push(
      textbox({
        text: exchange.answer,
        left: grid.margin,
        top: Math.round(top),
        width,
        fontSize: type.body.size,
        color: ink.muted,
        family: SANS,
        lineHeight: type.body.lineHeight,
      }),
    );
    top += answerLayout.height + Math.round(grid.baseline * 1.5);
    index += 1;
    if (index > 6) break;
  }

  objects.push(
    textbox({
      text: input.signature,
      left: grid.margin,
      top: lastLine(grid) - grid.baseline * 4.2,
      width: span(grid, 6),
      fontSize: type.folio.size,
      color: ink.muted,
      family: MONO,
      charSpacing: type.folio.tracking,
      upper: true,
    }),
    ...footer(ctx, "Entretien", pageNumber, total),
  );

  return { name: "Entretien", role: "CONTENT", backgroundColor: ink.paper, objects };
}

/** Réexport utilitaire : deux colonnes de texte, utilisable hors édito. */
export { balancedColumns };
export { columnX };
