/**
 * Composition des pages — le cœur du rendu « print ».
 *
 * Principe : un document élégant n'est pas une accumulation d'effets, c'est une
 * grille tenue. Toutes les positions de ce module dérivent de trois valeurs :
 * la largeur de page, la marge (proportionnelle, jamais un nombre magique) et
 * une échelle typographique modulaire. Changer de format ne casse donc rien :
 * un A5 et un A4 partagent la même hiérarchie, pas les mêmes pixels.
 *
 * Ce module est pur : ni Fabric, ni React, ni Prisma. Il produit des objets
 * sérialisables au format du scene graph, ce qui le rend testable sans canvas.
 *
 * Deux règles d'esthétique, appliquées partout :
 *  - le vide est un matériau : la marge basse d'une couverture reste vide ;
 *  - un seul accent par page. La couleur de marque souligne, elle ne remplit pas.
 */

export interface Palette {
  readonly ink: string;
  readonly paper: string;
  readonly accent: string;
  readonly muted: string;
}

export const DEFAULT_PALETTE: Palette = {
  ink: "#0C0E13",
  paper: "#FCFAF6",
  accent: "#C6A15B",
  muted: "#8A8578",
};

export interface PageGeometry {
  readonly widthPx: number;
  readonly heightPx: number;
}

export interface TypeScale {
  readonly display: number;
  readonly title: number;
  readonly lead: number;
  readonly body: number;
  readonly caption: number;
  readonly margin: number;
}

/**
 * Échelle typographique dérivée de la largeur.
 *
 * Les rapports (10,5 % / 6,2 % / 2,6 % / 1,9 % / 1,4 %) donnent une hiérarchie
 * lisible à toutes les tailles : un titre de couverture occupe environ un
 * dixième de la largeur, ce qui produit l'effet « affiche » recherché sans
 * dépasser la zone de sécurité.
 */
export function typeScale(widthPx: number): TypeScale {
  return {
    display: Math.round(widthPx * 0.105),
    title: Math.round(widthPx * 0.062),
    lead: Math.round(widthPx * 0.026),
    body: Math.round(widthPx * 0.019),
    caption: Math.round(widthPx * 0.014),
    margin: Math.round(Math.max(widthPx * 0.078, 96)),
  };
}

/**
 * Largeur moyenne d'un glyphe, en em, par famille.
 *
 * Ces ratios ne servent pas au rendu — Fabric mesure les vraies métriques — mais
 * au calcul de la hauteur d'un bloc de texte. Sous-estimer cette hauteur est le
 * défaut qui casse une couverture : le titre passe sur trois lignes et le chapô
 * vient se poser dessus. Georgia est plus étroite qu'Inter, Courier est large.
 */
const GLYPH_EM: Readonly<Record<string, number>> = {
  Georgia: 0.66,
  Inter: 0.60,
  "Courier New": 0.62,
};

/**
 * Plancher d'interligne retenu pour le calcul de hauteur.
 *
 * Une couverture est composée en interligne 0,98 : c'est beau, mais les glyphes
 * (ascendantes et descendantes) débordent leur boîte. Constaté en production :
 * un titre de quatre lignes mordait sur le chapô. On mesure donc avec 1,15
 * minimum — une hauteur de bloc ne doit jamais être sous-estimée.
 */
const MIN_LAYOUT_LINE_HEIGHT = 1.15;

/**
 * Hauteur d'un bloc de texte, calculée par retour à la ligne glouton.
 *
 * Le résultat est une majoration prudente : en cas d'erreur, on préfère un
 * blanc trop grand à deux blocs superposés.
 */
export function estimateTextLayout(opts: {
  readonly text: string;
  readonly fontSize: number;
  readonly width: number;
  readonly fontFamily?: string;
  readonly lineHeight?: number;
  readonly charSpacing?: number;
}): { readonly lines: number; readonly height: number } {
  const em = GLYPH_EM[opts.fontFamily ?? "Inter"] ?? 0.52;
  const tracking = opts.charSpacing ? (opts.charSpacing / 1000) * opts.fontSize : 0;
  const charWidth = Math.max(1, em * opts.fontSize + tracking);
  const perLine = Math.max(1, Math.floor(opts.width / charWidth));
  const words = opts.text.split(/\s+/).filter(Boolean);

  let lines = 1;
  let current = 0;
  for (const word of words) {
    const needed = word.length + (current > 0 ? 1 : 0);
    if (current > 0 && current + needed > perLine) {
      lines += 1;
      current = word.length;
    } else {
      current += needed;
    }
  }

  return {
    lines,
    height: lines * opts.fontSize * Math.max(opts.lineHeight ?? MIN_LAYOUT_LINE_HEIGHT, MIN_LAYOUT_LINE_HEIGHT),
  };
}

/**
 * Réduit une taille de corps jusqu'à ce que la ligne tienne dans la largeur.
 *
 * Constaté en production : « 4,2 M€ » mesuré pour une ligne en sortait sur deux
 * — les chiffres et le signe euro sont plus larges qu'une lettre moyenne — et le
 * « M€ » venait recouvrir le libellé posé dessous. On préfère une valeur un peu
 * plus petite qu'une valeur coupée.
 */
export function fitFontSize(opts: {
  readonly text: string;
  readonly maxWidth: number;
  readonly preferred: number;
  readonly minimum: number;
  readonly emRatio?: number;
}): number {
  const ratio = opts.emRatio ?? 0.64;
  const needed = opts.text.length * ratio;
  if (needed <= 0) return opts.preferred;
  const fitted = Math.floor(opts.maxWidth / needed);
  return Math.max(opts.minimum, Math.min(opts.preferred, fitted));
}

export type SceneObject = Record<string, unknown>;

export interface TextSpec {
  readonly text: string;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly fontSize: number;
  readonly color: string;
  readonly weight?: "normal" | "bold" | "300" | "500";
  readonly family?: string;
  readonly lineHeight?: number;
  readonly charSpacing?: number;
  readonly align?: "left" | "center" | "right";
  readonly upper?: boolean;
}

export function textbox(spec: TextSpec): SceneObject {
  return {
    type: "textbox",
    version: "5.3.0",
    left: Math.round(spec.left),
    top: Math.round(spec.top),
    width: Math.round(spec.width),
    text: spec.upper ? spec.text.toUpperCase() : spec.text,
    fontSize: spec.fontSize,
    fontFamily: spec.family ?? "Inter",
    fontWeight: spec.weight ?? "normal",
    fill: spec.color,
    lineHeight: spec.lineHeight ?? 1.15,
    charSpacing: spec.charSpacing ?? 0,
    textAlign: spec.align ?? "left",
    ...(spec.upper ? { textTransform: "uppercase" } : {}),
  };
}

export function rule(opts: {
  left: number;
  top: number;
  width: number;
  height?: number;
  color: string;
}): SceneObject {
  return {
    type: "rect",
    version: "5.3.0",
    left: Math.round(opts.left),
    top: Math.round(opts.top),
    width: Math.round(opts.width),
    height: Math.max(2, Math.round(opts.height ?? 3)),
    fill: opts.color,
    strokeWidth: 0,
  };
}

export function frame(opts: {
  left: number;
  top: number;
  width: number;
  height: number;
  color: string;
  strokeWidth?: number;
  fill?: string;
}): SceneObject {
  return {
    type: "rect",
    version: "5.3.0",
    left: Math.round(opts.left),
    top: Math.round(opts.top),
    width: Math.round(opts.width),
    height: Math.round(opts.height),
    fill: opts.fill ?? "transparent",
    stroke: opts.color,
    strokeWidth: opts.strokeWidth ?? 2,
  };
}

export interface DocumentIdentity {
  readonly title: string;
  readonly kicker: string;
  readonly brand: string;
  readonly lead?: string;
  readonly pageNumber?: number;
  readonly totalPages?: number;
}

function folio(identity: DocumentIdentity, scale: TypeScale, page: PageGeometry): SceneObject {
  const label = String(identity.pageNumber ?? 1).padStart(2, "0");
  return textbox({
    text: label,
    left: page.widthPx - scale.margin - 160,
    top: page.heightPx - scale.margin - scale.caption,
    width: 160,
    fontSize: scale.caption,
    color: DEFAULT_PALETTE.muted,
    family: "Courier New",
    charSpacing: 220,
    align: "right",
  });
}

function brandMark(identity: DocumentIdentity, scale: TypeScale, top: number): SceneObject {
  return textbox({
    text: identity.brand,
    left: scale.margin,
    top,
    width: Math.round(scale.margin * 6),
    fontSize: scale.caption,
    color: DEFAULT_PALETTE.muted,
    family: "Courier New",
    charSpacing: 320,
    upper: true,
  });
}

/**
 * Couverture : la page qui doit arrêter le défilement.
 *
 * Tension par contraste, pas par ornement : un sur-titre minuscule en
 * capitales espacées, un titre énorme en bas de cadre, et beaucoup de vide
 * entre les deux. Le regard descend — c'est ce qui rend une couverture
 * éditoriale lisible en un dixième de seconde.
 */
export function composeCover(
  identity: DocumentIdentity,
  page: PageGeometry,
  palette: Palette = DEFAULT_PALETTE,
): SceneObject[] {
  const scale = typeScale(page.widthPx);
  const contentWidth = page.widthPx - scale.margin * 2;
  const objects: SceneObject[] = [];

  objects.push(rule({ left: scale.margin, top: scale.margin, width: Math.round(contentWidth * 0.18), height: 4, color: palette.accent }));

  objects.push(
    textbox({
      text: identity.kicker,
      left: scale.margin,
      top: scale.margin + scale.caption * 2.2,
      width: contentWidth,
      fontSize: scale.caption,
      color: palette.muted,
      family: "Courier New",
      charSpacing: 260,
      upper: true,
    }),
  );

  const titleTop = Math.round(page.heightPx * 0.46);
  const titleWidth = Math.round(contentWidth * 0.92);
  const leadWidth = Math.round(contentWidth * 0.58);
  const ruleTopForTitle = page.heightPx - scale.margin - scale.lead * 2.4;

  const leadLayoutForTitle = identity.lead
    ? estimateTextLayout({
        text: identity.lead,
        fontSize: scale.lead,
        width: leadWidth,
        lineHeight: 1.45,
      })
    : { lines: 0, height: 0 };

  // Même logique que la couverture éditoriale : c'est la taille du titre qui
  // s'adapte, jamais la position du chapô. Un titre long rapetisse au lieu de
  // venir se poser sur le texte suivant.
  let displaySize = scale.display;
  let titleLayout = estimateTextLayout({
    text: identity.title,
    fontSize: displaySize,
    width: titleWidth,
    fontFamily: "Georgia",
    lineHeight: 0.98,
  });

  while (
    titleTop + titleLayout.height + scale.lead * 0.8 + leadLayoutForTitle.height + scale.body > ruleTopForTitle &&
    displaySize > page.widthPx * 0.04
  ) {
    displaySize = Math.round(displaySize * 0.94);
    titleLayout = estimateTextLayout({
      text: identity.title,
      fontSize: displaySize,
      width: titleWidth,
      fontFamily: "Georgia",
      lineHeight: 0.98,
    });
  }

  objects.push(
    textbox({
      text: identity.title,
      left: scale.margin,
      top: titleTop,
      width: titleWidth,
      fontSize: displaySize,
      color: palette.ink,
      weight: "300",
      lineHeight: 0.98,
      family: "Georgia",
    }),
  );

  if (identity.lead) {
    const leadLayout = leadLayoutForTitle;
    const ruleTop = ruleTopForTitle;
    const leadTop = titleTop + titleLayout.height + Math.round(scale.lead * 0.8);

    objects.push(
      textbox({
        text: identity.lead,
        left: scale.margin,
        top: Math.round(leadTop),
        width: leadWidth,
        fontSize: scale.lead,
        color: palette.muted,
        lineHeight: 1.45,
      }),
    );
  }

  objects.push(
    rule({
      left: scale.margin,
      top: page.heightPx - scale.margin - scale.lead * 2.4,
      width: contentWidth,
      height: 2,
      color: palette.accent,
    }),
  );

  objects.push(brandMark(identity, scale, page.heightPx - scale.margin - scale.caption * 1.2));
  objects.push(folio(identity, scale, page));

  return objects;
}

/**
 * Page éditoriale : une colonne de lecture, une marge d'accroche.
 * Le titre de section reste à gauche, le corps occupe 62 % de la largeur —
 * au-delà, l'œil perd la ligne.
 */
export function composeEditorial(
  identity: DocumentIdentity,
  page: PageGeometry,
  options: { heading: string; paragraphs: readonly string[] },
  palette: Palette = DEFAULT_PALETTE,
): SceneObject[] {
  const scale = typeScale(page.widthPx);
  const contentWidth = page.widthPx - scale.margin * 2;
  const objects: SceneObject[] = [];

  objects.push(brandMark(identity, scale, scale.margin));
  objects.push(
    rule({ left: scale.margin, top: scale.margin + scale.caption * 2.6, width: contentWidth, height: 2, color: palette.muted }),
  );

  objects.push(
    textbox({
      text: options.heading,
      left: scale.margin,
      top: scale.margin + scale.caption * 6,
      width: Math.round(contentWidth * 0.74),
      fontSize: scale.title,
      color: palette.ink,
      weight: "300",
      family: "Georgia",
      lineHeight: 1.08,
    }),
  );

  const bodyWidth = Math.round(contentWidth * 0.62);
  const headingLayout = estimateTextLayout({
    text: options.heading,
    fontSize: scale.title,
    width: Math.round(contentWidth * 0.74),
    fontFamily: "Georgia",
    lineHeight: 1.08,
  });

  let cursor = scale.margin + scale.caption * 6 + headingLayout.height + Math.round(scale.body * 1.2);
  for (const paragraph of options.paragraphs) {
    const layout = estimateTextLayout({
      text: paragraph,
      fontSize: scale.body,
      width: bodyWidth,
      lineHeight: 1.62,
    });
    objects.push(
      textbox({
        text: paragraph,
        left: scale.margin,
        top: Math.round(cursor),
        width: bodyWidth,
        fontSize: scale.body,
        color: palette.ink,
        lineHeight: 1.62,
      }),
    );
    cursor += layout.height + Math.round(scale.body * 1.1);
  }

  objects.push(folio(identity, scale, page));
  return objects;
}

export interface MetricItem {
  readonly label: string;
  readonly value: string;
  readonly delta?: string;
}

/**
 * Bandeau d'indicateurs : trois colonnes séparées par des filets verticaux.
 * La valeur domine, le libellé chuchote — hiérarchie inversée du texte courant,
 * qui est ce qui fait lire un chiffre avant de lire son intitulé.
 */
export function composeMetrics(
  identity: DocumentIdentity,
  page: PageGeometry,
  metrics: readonly MetricItem[],
  palette: Palette = DEFAULT_PALETTE,
): SceneObject[] {
  const scale = typeScale(page.widthPx);
  const contentWidth = page.widthPx - scale.margin * 2;
  const objects: SceneObject[] = [];

  objects.push(brandMark(identity, scale, scale.margin));
  objects.push(
    textbox({
      text: "Indicateurs",
      left: scale.margin,
      top: scale.margin + scale.caption * 6,
      width: contentWidth,
      fontSize: scale.caption,
      color: palette.accent,
      family: "Courier New",
      charSpacing: 300,
      upper: true,
    }),
  );

  objects.push(
    textbox({
      text: "Trois lectures de la période, choisies pour ce qu'elles engagent.",
      left: scale.margin,
      top: scale.margin + scale.caption * 9,
      width: Math.round(contentWidth * 0.52),
      fontSize: scale.body,
      color: palette.muted,
      lineHeight: 1.55,
    }),
  );

  const columns = Math.max(1, Math.min(metrics.length, 3));
  const columnWidth = contentWidth / columns;
  // Le bandeau s'aligne sur la ligne de titre de la couverture : le lecteur
  // retrouve le même horizon d'une page à l'autre, ce qui fait la différence
  // entre un document composé et une suite de pages juxtaposées.
  const bandTop = Math.round(page.heightPx * 0.46);

  metrics.slice(0, 3).forEach((metric, index) => {
    const left = scale.margin + index * columnWidth;

    if (index > 0) {
      objects.push(
        rule({ left: left - scale.caption, top: bandTop, width: 2, height: Math.round(scale.display * 2.1), color: palette.muted }),
      );
    }

    const valueWidth = Math.round(columnWidth * 0.94);
    const valueSize = fitFontSize({
      text: metric.value,
      maxWidth: valueWidth,
      preferred: Math.round(scale.display * 0.78),
      minimum: Math.round(scale.caption * 1.6),
    });
    const valueLayout = estimateTextLayout({
      text: metric.value,
      fontSize: valueSize,
      width: valueWidth,
      fontFamily: "Georgia",
      lineHeight: 1,
    });

    objects.push(
      textbox({
        text: metric.value,
        left,
        top: bandTop,
        width: valueWidth,
        fontSize: valueSize,
        color: palette.ink,
        weight: "300",
        family: "Georgia",
        lineHeight: 1,
      }),
    );

    const labelTop = Math.round(bandTop + valueLayout.height + scale.caption * 0.8);
    const labelLayout = estimateTextLayout({
      text: metric.label,
      fontSize: scale.caption,
      width: Math.round(columnWidth * 0.9),
      charSpacing: 140,
    });

    objects.push(
      textbox({
        text: metric.label,
        left,
        top: labelTop,
        width: Math.round(columnWidth * 0.9),
        fontSize: scale.caption,
        color: palette.muted,
        charSpacing: 140,
        upper: true,
      }),
    );

    if (metric.delta) {
      objects.push(
        textbox({
          text: metric.delta,
          left,
          top: Math.round(labelTop + labelLayout.height + scale.body * 0.5),
          width: Math.round(columnWidth * 0.9),
          fontSize: scale.body,
          color: palette.accent,
        }),
      );
    }
  });

  objects.push(
    rule({
      left: scale.margin,
      top: Math.round(bandTop + scale.display * 2.05),
      width: Math.round(contentWidth * 0.16),
      height: 3,
      color: palette.accent,
    }),
  );

  objects.push(folio(identity, scale, page));
  return objects;
}

/** Galerie : cadres réguliers, gouttière constante, aucun chevauchement. */
export function composeGallery(
  identity: DocumentIdentity,
  page: PageGeometry,
  options: { heading: string; slots: number },
  palette: Palette = DEFAULT_PALETTE,
): SceneObject[] {
  const scale = typeScale(page.widthPx);
  const contentWidth = page.widthPx - scale.margin * 2;
  const objects: SceneObject[] = [];

  objects.push(brandMark(identity, scale, scale.margin));
  objects.push(
    textbox({
      text: options.heading,
      left: scale.margin,
      top: scale.margin + scale.caption * 5,
      width: contentWidth,
      fontSize: scale.title,
      color: palette.ink,
      weight: "300",
      family: "Georgia",
    }),
  );

  const columns = 2;
  const rows = Math.ceil(options.slots / columns);
  const gutter = Math.round(scale.margin * 0.5);
  const cellWidth = (contentWidth - gutter) / columns;
  const cellHeight = Math.round(cellWidth * 0.72);
  const gridTop = scale.margin + scale.caption * 5 + scale.title * 2;

  for (let index = 0; index < options.slots; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const cellLeft = scale.margin + column * (cellWidth + gutter);
    const cellTop = gridTop + row * (cellHeight + gutter);

    objects.push(
      frame({
        left: cellLeft,
        top: cellTop,
        width: Math.round(cellWidth),
        height: row === rows - 1 && options.slots % columns !== 0 ? Math.round(cellHeight) : cellHeight,
        color: palette.muted,
        strokeWidth: 2,
        fill: palette.paper,
      }),
    );

    // Un cadre vide sans repère se lit comme une image qui n'a pas chargé.
    // Le repère rend l'attente explicite et donne la numérotation au maquettiste.
    objects.push(
      textbox({
        text: `Emplacement ${String(index + 1).padStart(2, "0")}`,
        left: cellLeft + Math.round(cellWidth * 0.06),
        top: cellTop + Math.round(cellHeight * 0.06),
        width: Math.round(cellWidth * 0.8),
        fontSize: scale.caption,
        color: palette.muted,
        family: "Courier New",
        charSpacing: 180,
        upper: true,
      }),
    );
  }

  objects.push(folio(identity, scale, page));
  return objects;
}

/** Page de contact : sobre, une ligne d'accent, des coordonnées alignées. */
export function composeContact(
  identity: DocumentIdentity,
  page: PageGeometry,
  options: { lines: readonly string[] },
  palette: Palette = DEFAULT_PALETTE,
): SceneObject[] {
  const scale = typeScale(page.widthPx);
  const contentWidth = page.widthPx - scale.margin * 2;
  const objects: SceneObject[] = [];

  objects.push(
    rule({ left: scale.margin, top: Math.round(page.heightPx * 0.38), width: Math.round(contentWidth * 0.22), height: 4, color: palette.accent }),
  );

  const titleTop = Math.round(page.heightPx * 0.42);
  const contactTitleLayout = estimateTextLayout({
    text: identity.title,
    fontSize: scale.title,
    width: Math.round(contentWidth * 0.7),
    fontFamily: "Georgia",
  });

  objects.push(
    textbox({
      text: identity.title,
      left: scale.margin,
      top: titleTop,
      width: Math.round(contentWidth * 0.7),
      fontSize: scale.title,
      color: palette.ink,
      weight: "300",
      family: "Georgia",
    }),
  );

  // Le premier bloc de coordonnées respire : collé au titre, il se lit comme
  // une continuation du titre au lieu d'une information distincte.
  let cursor = titleTop + contactTitleLayout.height + Math.round(scale.body * 2.6);
  for (const line of options.lines) {
    const layout = estimateTextLayout({
      text: line,
      fontSize: scale.body,
      width: Math.round(contentWidth * 0.6),
      lineHeight: 1.6,
    });
    objects.push(
      textbox({
        text: line,
        left: scale.margin,
        top: Math.round(cursor),
        width: Math.round(contentWidth * 0.6),
        fontSize: scale.body,
        color: palette.muted,
        lineHeight: 1.6,
      }),
    );
    cursor += layout.height + Math.round(scale.body * 0.9);
  }

  objects.push(brandMark(identity, scale, page.heightPx - scale.margin - scale.caption));
  objects.push(folio(identity, scale, page));
  return objects;
}
