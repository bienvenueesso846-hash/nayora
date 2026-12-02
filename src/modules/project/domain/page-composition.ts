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

type SceneObject = Record<string, unknown>;

interface TextSpec {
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

function textbox(spec: TextSpec): SceneObject {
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

function rule(opts: {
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

function frame(opts: {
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
  objects.push(
    textbox({
      text: identity.title,
      left: scale.margin,
      top: titleTop,
      width: Math.round(contentWidth * 0.92),
      fontSize: scale.display,
      color: palette.ink,
      weight: "300",
      lineHeight: 0.98,
      family: "Georgia",
    }),
  );

  if (identity.lead) {
    objects.push(
      textbox({
        text: identity.lead,
        left: scale.margin,
        top: titleTop + scale.display * 1.6,
        width: Math.round(contentWidth * 0.58),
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

  let cursor = scale.margin + scale.caption * 6 + scale.title * 2.2;
  for (const paragraph of options.paragraphs) {
    objects.push(
      textbox({
        text: paragraph,
        left: scale.margin,
        top: cursor,
        width: Math.round(contentWidth * 0.62),
        fontSize: scale.body,
        color: palette.ink,
        lineHeight: 1.62,
      }),
    );
    cursor += scale.body * (paragraph.length > 240 ? 9 : 5);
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

  const columns = Math.max(1, Math.min(metrics.length, 3));
  const columnWidth = contentWidth / columns;
  const bandTop = Math.round(page.heightPx * 0.34);

  metrics.slice(0, 3).forEach((metric, index) => {
    const left = scale.margin + index * columnWidth;

    if (index > 0) {
      objects.push(
        rule({ left: left - scale.caption, top: bandTop, width: 2, height: Math.round(scale.display * 2.1), color: palette.muted }),
      );
    }

    objects.push(
      textbox({
        text: metric.value,
        left,
        top: bandTop,
        width: Math.round(columnWidth * 0.92),
        fontSize: Math.round(scale.display * 0.78),
        color: palette.ink,
        weight: "300",
        family: "Georgia",
        lineHeight: 1,
      }),
    );

    objects.push(
      textbox({
        text: metric.label,
        left,
        top: bandTop + scale.display * 0.92,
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
          top: bandTop + scale.display * 1.42,
          width: Math.round(columnWidth * 0.9),
          fontSize: scale.body,
          color: palette.accent,
        }),
      );
    }
  });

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
    objects.push(
      frame({
        left: scale.margin + column * (cellWidth + gutter),
        top: gridTop + row * (cellHeight + gutter),
        width: Math.round(cellWidth),
        height: row === rows - 1 && options.slots % columns !== 0 ? Math.round(cellHeight) : cellHeight,
        color: palette.muted,
        strokeWidth: 2,
        fill: palette.paper,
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

  objects.push(
    textbox({
      text: identity.title,
      left: scale.margin,
      top: Math.round(page.heightPx * 0.42),
      width: Math.round(contentWidth * 0.7),
      fontSize: scale.title,
      color: palette.ink,
      weight: "300",
      family: "Georgia",
    }),
  );

  let cursor = Math.round(page.heightPx * 0.42) + scale.title * 2;
  for (const line of options.lines) {
    objects.push(
      textbox({
        text: line,
        left: scale.margin,
        top: cursor,
        width: Math.round(contentWidth * 0.6),
        fontSize: scale.body,
        color: palette.muted,
        lineHeight: 1.6,
      }),
    );
    cursor += scale.body * 2.1;
  }

  objects.push(brandMark(identity, scale, page.heightPx - scale.margin - scale.caption));
  objects.push(folio(identity, scale, page));
  return objects;
}
