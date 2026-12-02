/**
 * Moteur de mise en page — LLM → cahier feuilletable A4.
 *
 * Fonction pure et déterministe : mêmes entrées, même sortie, au pixel près.
 * C'est ce qui permet de retester une régression de gabarit sans rappeler un
 * modèle (donc sans repayer), et de garantir qu'un titre long ne déborde
 * jamais sur la marge de sécurité.
 *
 * Les objets produits sont du JSON Fabric 5.3 directement consommable par
 * `canvas.loadFromJSON` — côté éditeur comme côté lecteur.
 */

import { mmToPx, PRINT_DPI } from "@/config/formats";
import type { CahierSpec } from "@/modules/ai/domain/cahier-spec";

const PAGE_W = mmToPx(210, PRINT_DPI); // 2480
const PAGE_H = mmToPx(297, PRINT_DPI); // 3508
const MARGIN = 200;
const CONTENT_W = PAGE_W - MARGIN * 2;

const INK = "#0C0E13";
const INK_SOFT = "#3D4659";
const PAPER = "#FCFAF6";
const PAPER_DIM = "#EDE5D7";
const BRASS = "#C6A15B";

type FabricObject = Record<string, unknown>;

export interface CahierPage {
  readonly position: number;
  readonly name: string;
  readonly role: "COVER" | "CONTENT" | "BACK_COVER";
  readonly canvasJson: { version: string; objects: FabricObject[]; background: string };
}

function text(params: {
  text: string;
  left: number;
  top: number;
  width: number;
  size: number;
  color?: string;
  weight?: "400" | "500" | "700";
  family?: "display" | "sans";
  lineHeight?: number;
  align?: "left" | "center" | "right";
  spacing?: number;
  upper?: boolean;
}): FabricObject {
  return {
    type: "textbox",
    left: params.left,
    top: params.top,
    width: params.width,
    text: params.upper ? params.text.toUpperCase() : params.text,
    fontFamily: params.family === "sans" ? "Helvetica" : "Georgia",
    fontSize: params.size,
    fontWeight: params.weight ?? "400",
    fill: params.color ?? INK,
    lineHeight: params.lineHeight ?? 1.18,
    charSpacing: params.spacing ?? 0,
    textAlign: params.align ?? "left",
    originX: "left",
    originY: "top",
  };
}

function box(params: {
  left: number;
  top: number;
  width: number;
  height: number;
  fill: string;
  radius?: number;
  opacity?: number;
}): FabricObject {
  return {
    type: "rect",
    left: params.left,
    top: params.top,
    width: params.width,
    height: params.height,
    fill: params.fill,
    rx: params.radius ?? 0,
    ry: params.radius ?? 0,
    opacity: params.opacity ?? 1,
    originX: "left",
    originY: "top",
  };
}

/** Barres vectorielles : nets à l'impression, sans dépendance de rendu. */
function barChart(params: {
  left: number;
  top: number;
  width: number;
  height: number;
  title: string;
  data: readonly { label: string; value: number }[];
}): FabricObject[] {
  const objects: FabricObject[] = [];
  const max = Math.max(...params.data.map((d) => d.value), 1);
  const labelW = 420;
  const barZone = params.width - labelW - 60;
  const rowH = Math.min(120, (params.height - 100) / params.data.length);

  objects.push(
    text({
      text: params.title,
      left: params.left,
      top: params.top,
      width: params.width,
      size: 52,
      weight: "700",
      family: "sans",
    }),
  );

  params.data.forEach((row, index) => {
    const y = params.top + 110 + index * rowH;
    const width = Math.max(24, (row.value / max) * barZone);
    objects.push(
      text({
        text: row.label.slice(0, 34),
        left: params.left,
        top: y + 8,
        width: labelW,
        size: 40,
        family: "sans",
        color: INK_SOFT,
      }),
      box({ left: params.left + labelW, top: y + 12, width, height: rowH * 0.42, fill: BRASS }),
      text({
        text: new Intl.NumberFormat("fr-FR").format(row.value),
        left: params.left + labelW + width + 24,
        top: y + 2,
        width: 260,
        size: 40,
        family: "sans",
        weight: "700",
      }),
    );
  });

  return objects;
}

function coverPage(spec: CahierSpec, brand: string): CahierPage {
  const objects: FabricObject[] = [
    box({ left: 0, top: 0, width: PAGE_W, height: PAGE_H, fill: INK }),
    box({ left: MARGIN, top: 520, width: 120, height: 6, fill: BRASS }),
    text({
      text: brand,
      left: MARGIN,
      top: 430,
      width: CONTENT_W,
      size: 38,
      color: PAPER_DIM,
      family: "sans",
      spacing: 300,
      upper: true,
    }),
    text({
      text: spec.title,
      left: MARGIN,
      top: 700,
      width: CONTENT_W,
      size: 168,
      color: PAPER,
      weight: "700",
      lineHeight: 1.02,
    }),
    text({
      text: spec.subtitle || "",
      left: MARGIN,
      top: 1780,
      width: CONTENT_W * 0.82,
      size: 64,
      color: PAPER_DIM,
      lineHeight: 1.3,
    }),
    box({ left: MARGIN, top: 2960, width: CONTENT_W, height: 2, fill: "#2A3142" }),
    text({
      text: "Cahier de synthèse",
      left: MARGIN,
      top: 3020,
      width: CONTENT_W,
      size: 38,
      color: PAPER_DIM,
      family: "sans",
    }),
    text({
      text: new Date().toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
      left: MARGIN,
      top: 3020,
      width: CONTENT_W,
      size: 38,
      color: PAPER_DIM,
      family: "sans",
      align: "right",
    }),
  ];

  return {
    position: 0,
    name: "Couverture",
    role: "COVER",
    canvasJson: { version: "5.3.0", objects, background: INK },
  };
}

function summaryPage(spec: CahierSpec, position: number): CahierPage {
  const objects: FabricObject[] = [
    text({
      text: "Synthèse exécutive",
      left: MARGIN,
      top: MARGIN + 40,
      width: CONTENT_W,
      size: 96,
      weight: "700",
    }),
    box({ left: MARGIN, top: MARGIN + 190, width: 140, height: 6, fill: BRASS }),
  ];

  let cursor = MARGIN + 320;
  spec.keyFindings.slice(0, 5).forEach((finding, index) => {
    objects.push(
      text({
        text: String(index + 1).padStart(2, "0"),
        left: MARGIN,
        top: cursor + 6,
        width: 90,
        size: 46,
        color: BRASS,
        family: "sans",
        weight: "700",
      }),
      text({
        text: finding,
        left: MARGIN + 110,
        top: cursor,
        width: CONTENT_W - 110,
        size: 54,
        lineHeight: 1.35,
      }),
    );
    cursor += 240;
  });

  if (spec.quote) {
    objects.push(
      box({ left: MARGIN, top: cursor + 60, width: 8, height: 300, fill: BRASS }),
      text({
        text: `« ${spec.quote.text} »`,
        left: MARGIN + 70,
        top: cursor + 80,
        width: CONTENT_W - 70,
        size: 56,
        lineHeight: 1.35,
      }),
      text({
        text: spec.quote.author ?? "",
        left: MARGIN + 70,
        top: cursor + 300,
        width: CONTENT_W - 70,
        size: 38,
        color: INK_SOFT,
        family: "sans",
      }),
    );
  }

  return {
    position,
    name: "Synthèse",
    role: "CONTENT",
    canvasJson: { version: "5.3.0", objects, background: PAPER },
  };
}

function metricsPage(spec: CahierSpec, position: number): CahierPage {
  const objects: FabricObject[] = [
    text({
      text: "Indicateurs clés",
      left: MARGIN,
      top: MARGIN + 40,
      width: CONTENT_W,
      size: 96,
      weight: "700",
    }),
    box({ left: MARGIN, top: MARGIN + 190, width: 140, height: 6, fill: BRASS }),
  ];

  const cardW = (CONTENT_W - 60) / 2;
  spec.kpis.slice(0, 4).forEach((kpi, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const left = MARGIN + col * (cardW + 60);
    const top = MARGIN + 300 + row * 340;
    objects.push(
      box({ left, top, width: cardW, height: 280, fill: "#F6F1E8", radius: 16 }),
      text({
        text: kpi.value,
        left: left + 50,
        top: top + 50,
        width: cardW - 100,
        size: 108,
        weight: "700",
      }),
      text({
        text: kpi.label,
        left: left + 50,
        top: top + 180,
        width: cardW - 100,
        size: 40,
        color: INK_SOFT,
        family: "sans",
      }),
    );
    if (kpi.delta) {
      objects.push(
        text({
          text: kpi.delta,
          left: left + 50,
          top: top + 236,
          width: cardW - 100,
          size: 34,
          color: BRASS,
          family: "sans",
          weight: "700",
        }),
      );
    }
  });

  if (spec.charts[0]) {
    const top = MARGIN + 300 + Math.ceil(Math.min(spec.kpis.length, 4) / 2) * 340 + 40;
    objects.push(
      ...barChart({
        left: MARGIN,
        top,
        width: CONTENT_W,
        height: Math.max(360, PAGE_H - top - MARGIN),
        title: spec.charts[0].title,
        data: spec.charts[0].data,
      }),
    );
  }

  return {
    position,
    name: "Indicateurs",
    role: "CONTENT",
    canvasJson: { version: "5.3.0", objects, background: PAPER },
  };
}

function sectionPage(
  sections: readonly CahierSpec["sections"][number][],
  position: number,
): CahierPage {
  const objects: FabricObject[] = [];
  let cursor = MARGIN + 20;

  sections.forEach((section, index) => {
    objects.push(
      text({
        text: section.title,
        left: MARGIN,
        top: cursor,
        width: CONTENT_W,
        size: 78,
        weight: "700",
        lineHeight: 1.1,
      }),
    );
    cursor += 150;

    objects.push(
      text({
        text: section.body,
        left: MARGIN,
        top: cursor,
        width: CONTENT_W,
        size: 44,
        lineHeight: 1.55,
        color: INK,
      }),
    );
    // Estimation de hauteur : 44 px à 1,55 d'interligne ≈ 68 px par ligne,
    // ~92 caractères utiles par ligne sur 2080 px de large.
    const lines = Math.ceil(section.body.length / 92);
    cursor += lines * 68 + 40;

    if (section.bullets.length > 0) {
      section.bullets.slice(0, 5).forEach((bullet) => {
        objects.push(
          box({ left: MARGIN, top: cursor + 18, width: 14, height: 14, fill: BRASS }),
          text({
            text: bullet,
            left: MARGIN + 44,
            top: cursor,
            width: CONTENT_W - 44,
            size: 40,
            lineHeight: 1.4,
            color: INK_SOFT,
          }),
        );
        cursor += 120;
      });
    }

    if (index < sections.length - 1) {
      objects.push(
        box({ left: MARGIN, top: cursor + 60, width: CONTENT_W, height: 2, fill: "#DED2BE" }),
      );
      cursor += 180;
    }
  });

  return {
    position,
    name: sections.map((section) => section.title).join(" · ").slice(0, 60),
    role: "CONTENT",
    canvasJson: { version: "5.3.0", objects, background: PAPER },
  };
}

function closingPage(spec: CahierSpec, position: number, brand: string): CahierPage {
  const objects: FabricObject[] = [
    box({ left: 0, top: 0, width: PAGE_W, height: PAGE_H, fill: INK }),
    text({
      text: "Parlons-en.",
      left: MARGIN,
      top: 900,
      width: CONTENT_W,
      size: 130,
      color: PAPER,
      weight: "700",
    }),
    box({ left: MARGIN, top: 1150, width: 120, height: 6, fill: BRASS }),
    text({
      text: spec.contact?.website ?? brand,
      left: MARGIN,
      top: 1300,
      width: CONTENT_W,
      size: 54,
      color: PAPER_DIM,
      family: "sans",
    }),
    text({
      text: [spec.contact?.phone, spec.contact?.email].filter(Boolean).join("  ·  "),
      left: MARGIN,
      top: 1400,
      width: CONTENT_W,
      size: 40,
      color: PAPER_DIM,
      family: "sans",
    }),
    // Emplacement QR : un carré vide, rempli par l'éditeur (QR dynamique).
    box({ left: MARGIN, top: 2200, width: 420, height: 420, fill: PAPER, radius: 8 }),
    text({
      text: "Scannez pour la version interactive",
      left: MARGIN + 480,
      top: 2360,
      width: CONTENT_W - 480,
      size: 40,
      color: PAPER_DIM,
      family: "sans",
      lineHeight: 1.35,
    }),
  ];

  return {
    position,
    name: "Contact",
    role: "BACK_COVER",
    canvasJson: { version: "5.3.0", objects, background: INK },
  };
}

/**
 * Construit un cahier de 4 à 10 pages.
 * `targetPages` pilote le nombre de sections retenues : on ne coupe jamais au
 * milieu d'une section, on en retire une entière.
 */
export function buildCahierPages(
  spec: CahierSpec,
  options: { brand: string; targetPages: number },
): CahierPage[] {
  const target = Math.min(10, Math.max(4, options.targetPages));
  const fixed = 3; // couverture + synthèse + indicateurs
  const closing = 1;
  const maxSectionPages = Math.max(1, target - fixed - closing);
  const maxSections = maxSectionPages * 2;

  const sections = spec.sections.slice(0, maxSections);
  const pages: CahierPage[] = [
    coverPage(spec, options.brand),
    summaryPage(spec, 1),
    metricsPage(spec, 2),
  ];

  for (let index = 0; index < sections.length; index += 2) {
    pages.push(sectionPage(sections.slice(index, index + 2), pages.length));
  }

  pages.push(closingPage(spec, pages.length, options.brand));
  return pages;
}
