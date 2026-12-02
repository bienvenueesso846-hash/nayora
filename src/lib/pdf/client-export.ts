"use client";

/**
 * Export PDF côté client.
 *
 * Fabric ne rend pas de PDF : il rend des pixels. On rastérise donc chaque
 * page à sa résolution native (2 480 px pour un A4 300 DPI), puis on assemble
 * avec pdf-lib en conservant les dimensions physiques exactes (595 × 842 pt).
 *
 * Limite assumée : c'est du RGB, pas du CMJN. Un vrai flux imprimeur exige un
 * profil ICC et une séparation des encres — c'est le rôle du worker serveur,
 * pas du navigateur. Les fichiers produits ici sont conformes pour le web et
 * pour une impression bureautique, pas pour un façonnier offset.
 */

import { fabric } from "fabric";

export interface ExportPage {
  readonly id: string;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly dpi: number;
  readonly backgroundColor: string;
  readonly scene: unknown;
}

export interface ExportOptions {
  readonly title: string;
  readonly mode?: "print" | "web";
  readonly onProgress?: (done: number, total: number) => void;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function renderPage(
  page: ExportPage,
  mode: "print" | "web",
): Promise<{ bytes: Uint8Array; widthPt: number; heightPt: number }> {
  const multiplier = mode === "print" ? 1 : 0.55;
  const element = document.createElement("canvas");
  element.width = Math.round(page.widthPx * multiplier);
  element.height = Math.round(page.heightPx * multiplier);

  const canvas = new fabric.StaticCanvas(element, {
    width: element.width,
    height: element.height,
    backgroundColor: page.backgroundColor || "#FFFFFF",
    enableRetinaScaling: false,
  });

  const scene =
    page.scene && typeof page.scene === "object"
      ? (page.scene as Record<string, unknown>)
      : { version: "5.3.0", objects: [] };

  await new Promise<void>((resolve) => {
    canvas.loadFromJSON(scene, () => resolve());
  });

  canvas.setZoom(multiplier);
  canvas.setDimensions({ width: page.widthPx, height: page.heightPx });
  canvas.renderAll();

  const dataUrl = canvas.toDataURL({
    format: "jpeg",
    quality: mode === "print" ? 0.94 : 0.78,
    multiplier,
  });

  canvas.dispose();

  return {
    bytes: dataUrlToBytes(dataUrl),
    widthPt: (page.widthPx / page.dpi) * 72,
    heightPt: (page.heightPx / page.dpi) * 72,
  };
}

export async function exportProjectPdf(
  pages: readonly ExportPage[],
  options: ExportOptions,
): Promise<void> {
  const { PDFDocument } = await import("pdf-lib");
  const mode = options.mode ?? "print";
  const document = await PDFDocument.create();

  document.setTitle(options.title);
  document.setProducer("NAYORA");
  document.setCreator("NAYORA — atelier documentaire");

  for (const [index, page] of pages.entries()) {
    const rendered = await renderPage(page, mode);
    const image = await document.embedJpg(rendered.bytes);
    const pdfPage = document.addPage([rendered.widthPt, rendered.heightPt]);
    pdfPage.drawImage(image, {
      x: 0,
      y: 0,
      width: rendered.widthPt,
      height: rendered.heightPt,
    });
    options.onProgress?.(index + 1, pages.length);
  }

  const bytes = await document.save();
  const blob = new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);

  const link = window.document.createElement("a");
  link.href = url;
  link.download = `${options.title.replace(/[^\w\-]+/g, "-").toLowerCase()}-${mode}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
