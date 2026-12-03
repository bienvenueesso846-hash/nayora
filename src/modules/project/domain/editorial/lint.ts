/**
 * Contrôle typographique.
 *
 * Un document premium ne se juge pas à l'œil : il se vérifie. Les défauts qui
 * disqualifient une page sont mécaniques — un titre coupé au bord, une citation
 * posée sur le texte, un sommaire qui annonce une page fausse. Tous les trois
 * sont détectables sans goût, donc détectables automatiquement.
 *
 * Ce module tourne en test et à la création d'un projet : une édition qui ne
 * passe pas le contrôle n'est pas publiée silencieusement.
 */

import { estimateTextLayout, type SceneObject } from "../page-composition";
import type { BuiltPage } from "./blocks";
import { editorialGrid, type EditorialGrid } from "./grid";
import type { PageGeometry } from "../page-composition";

export type LintSeverity = "error" | "warning";

export interface LintFinding {
  readonly code:
    | "overflow"
    | "overlap"
    | "margin"
    | "measure"
    | "hierarchy"
    | "fill"
    | "toc";
  readonly severity: LintSeverity;
  readonly page: number;
  readonly message: string;
}

interface Box {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly text: string;
  readonly fontSize: number;
  readonly label: string;
}

function isTextBox(object: SceneObject): boolean {
  return object.type === "textbox" && typeof object.text === "string";
}

function measure(object: SceneObject, grid: EditorialGrid): Box {
  const text = typeof object.text === "string" ? object.text : "";
  const fontSize = typeof object.fontSize === "number" ? object.fontSize : grid.baseline * 0.5;
  const width = typeof object.width === "number" ? object.width : 0;
  const left = typeof object.left === "number" ? object.left : 0;
  const top = typeof object.top === "number" ? object.top : 0;
  const family = typeof object.fontFamily === "string" ? object.fontFamily : "Inter";
  const lineHeight = typeof object.lineHeight === "number" ? object.lineHeight : 1.15;
  const charSpacing = typeof object.charSpacing === "number" ? object.charSpacing : 0;

  const layout = estimateTextLayout({ text, fontSize, width, fontFamily: family, lineHeight, charSpacing });
  return {
    x1: left,
    y1: top,
    x2: left + width,
    y2: top + layout.height,
    text,
    fontSize,
    label: text.slice(0, 32).replace(/\s+/g, " "),
  };
}

function rectBox(object: SceneObject): { x1: number; y1: number; x2: number; y2: number } | null {
  if (object.type !== "rect") return null;
  const left = typeof object.left === "number" ? object.left : 0;
  const top = typeof object.top === "number" ? object.top : 0;
  const width = typeof object.width === "number" ? object.width : 0;
  const height = typeof object.height === "number" ? object.height : 0;
  return { x1: left, y1: top, x2: left + width, y2: top + height };
}

export function lintPage(page: BuiltPage, index: number, geometry: PageGeometry): LintFinding[] {
  const grid = editorialGrid(geometry);
  const findings: LintFinding[] = [];
  const number = index + 1;

  // Une mesure par objet, dans l'ordre des objets : l'indice reste celui du
  // scene graph, ce qui rend le message d'erreur pointable dans l'éditeur.
  const measured = page.objects.map((object) => (isTextBox(object) ? measure(object, grid) : rectBox(object)));
  const boxes = measured.filter((box): box is Box => box !== null && "text" in box);

  // 1. Rien ne sort de la page.
  for (const [objectIndex, object] of page.objects.entries()) {
    const box = measured[objectIndex];
    if (!box) continue;
    const tolerance = 1;
    if (box.x2 > grid.width + tolerance || box.y2 > grid.height + tolerance || box.x1 < -tolerance || box.y1 < -tolerance) {
      const label = typeof object.text === "string" ? object.text.slice(0, 24) : `objet ${objectIndex}`;
      findings.push({
        code: "overflow",
        severity: "error",
        page: number,
        message: `« ${label} » sort du format (${Math.round(box.x2)}×${Math.round(box.y2)} pour ${grid.width}×${grid.height}).`,
      });
    }
  }

  // 2. Aucun bloc de texte n'en recouvre un autre.
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i];
      const b = boxes[j];
      if (!a || !b) continue;
      if (a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2) {
        findings.push({
          code: "overlap",
          severity: "error",
          page: number,
          message: `« ${a.label} » recouvre « ${b.label} ».`,
        });
      }
    }
  }

  // 2 bis. Un filet fin ne traverse pas un texte.
  //
  // Le défaut le plus visible d'un document généré automatiquement : une règle
  // décorative posée « derrière » un titre, qui le barre. On ne contrôle que
  // les traits fins (hauteur < 10 px) : bandeaux et barres de graphique sont
  // des masses, pas des filets.
  const hairLines = page.objects
    .filter((object) => object.type === "rect" && typeof object.height === "number" && object.height < 10)
    .map((object) => rectBox(object))
    .filter((box): box is { x1: number; y1: number; x2: number; y2: number } => box !== null);

  for (const box of boxes) {
    for (const line of hairLines) {
      if (box.x1 < line.x2 && line.x1 < box.x2 && box.y1 < line.y2 && line.y1 < box.y2) {
        findings.push({
          code: "overlap",
          severity: "error",
          page: number,
          message: `Un filet traverse « ${box.label} ».`,
        });
        break;
      }
    }
  }

  // 2 ter. Aucun texte dans un cadre.
  //
  // Un cadre est un emplacement d'image : du texte posé dedans se retrouvera
  // par-dessus la photographie une fois celle-ci placée. Seul le repère de
  // l'emplacement a le droit d'être là — et il est désormais dessiné au-dessus.
  const frames = page.objects
    .filter(
      (object) =>
        object.type === "rect" &&
        typeof object.height === "number" &&
        object.height >= grid.baseline * 4 &&
        object.fill === "transparent",
    )
    .map((object) => rectBox(object))
    .filter((box): box is { x1: number; y1: number; x2: number; y2: number } => box !== null);

  for (const box of boxes) {
    for (const frameBox of frames) {
      if (box.x1 < frameBox.x2 && frameBox.x1 < box.x2 && box.y1 < frameBox.y2 && frameBox.y1 < box.y2) {
        findings.push({
          code: "overlap",
          severity: "error",
          page: number,
          message: `« ${box.label} » est posé dans un cadre d'image.`,
        });
        break;
      }
    }
  }

  // 3. Marge de sécurité : le texte ne colle jamais au bord.
  for (const box of boxes) {
    if (box.x1 < grid.margin - 4 || box.x2 > grid.width - grid.margin + 4) {
      findings.push({
        code: "margin",
        severity: "warning",
        page: number,
        message: `« ${box.label} » empiète sur la marge (${Math.round(box.x1)} → ${Math.round(box.x2)}).`,
      });
    }
  }

  // 4. Justesse de la mesure : ni 30 caractères par ligne, ni 100.
  for (const box of boxes) {
    if (box.fontSize < grid.width * 0.017 || box.fontSize > grid.width * 0.021) continue;
    const perLine = Math.round(box.x2 - box.x1) / (box.fontSize * 0.52);
    if (perLine > 82) {
      findings.push({
        code: "measure",
        severity: "warning",
        page: number,
        message: `Ligne trop longue (~${Math.round(perLine)} caractères) : « ${box.label} ».`,
      });
    }
  }

  // 5. Hiérarchie : le corps ne dépasse jamais le chapô, ni le chapô le titre.
  const sizes = [...new Set(boxes.map((box) => box.fontSize))].sort((a, b) => b - a);
  const bodySize = grid.width * 0.0186;
  const deckSize = grid.width * 0.0272;
  if (sizes.some((size) => size > deckSize + 2 && size < bodySize + 2)) {
    findings.push({
      code: "hierarchy",
      severity: "warning",
      page: number,
      message: "Un niveau de texte se glisse entre le corps et le chapô : la hiérarchie perd un cran.",
    });
  }

  // 6. Une page de contenu se remplit : le vide en bas n'est pas une intention,
  //    c'est un manque de matière.
  if (page.role === "CONTENT" || page.role === "SPREAD") {
    const bottom = boxes.reduce((max, box) => Math.max(max, box.y2), 0);
    if (bottom > 0 && bottom < grid.height * 0.55) {
      findings.push({
        code: "fill",
        severity: "warning",
        page: number,
        message: `Page remplie à ${Math.round((bottom / grid.height) * 100)} % : la moitié basse est vide.`,
      });
    }
  }

  return findings;
}

/**
 * Contrôle du sommaire : chaque entrée doit renvoyer à la page qui porte
 * réellement le titre annoncé. On compare le texte de la page cible au titre.
 */
export function lintIssue(pages: readonly BuiltPage[], geometry: PageGeometry): LintFinding[] {
  const findings = pages.flatMap((page, index) => lintPage(page, index, geometry));
  const contents = pages[1];
  if (!contents?.toc) return findings;

  for (const entry of contents.toc) {
    const target = pages[entry.page - 1];
    if (!target) {
      findings.push({
        code: "toc",
        severity: "error",
        page: 2,
        message: `Le sommaire renvoie à la page ${entry.page}, qui n'existe pas.`,
      });
      continue;
    }
    const carries = target.objects.some(
      (object) => isTextBox(object) && typeof object.text === "string" && object.text.includes(entry.title.slice(0, 18)),
    );
    if (!carries) {
      findings.push({
        code: "toc",
        severity: "error",
        page: 2,
        message: `Le sommaire annonce « ${entry.title} » en page ${entry.page}, qui ne porte pas ce titre.`,
      });
    }
  }

  return findings;
}

export function lintSummary(findings: readonly LintFinding[]): { errors: number; warnings: number } {
  return {
    errors: findings.filter((finding) => finding.severity === "error").length,
    warnings: findings.filter((finding) => finding.severity === "warning").length,
  };
}
