/**
 * Contrat de sérialisation du canvas.
 *
 * Le client envoie un document ; le serveur ne le croit jamais. Sans ce
 * schéma, un `canvasJson` malformé (ou un POST forgé) entre en base et casse
 * l'éditeur pour toute l'équipe au prochain chargement — un bug impossible à
 * rattacher à sa cause.
 *
 * On valide l'enveloppe et les invariants métier (positions, dimensions,
 * nombre de pages), pas chaque propriété interne de Fabric : ce serait un
 * couplage rigide à la version 5.3 et un enfer à maintenir.
 */

import { z } from "zod";

/** Version du schéma de scène, alignée sur Fabric 5.3. */
export const SCENE_VERSION = "5.3.0" as const;
export const MAX_PAGES_PER_PROJECT = 120;
export const MAX_ELEMENTS_PER_PROJECT = 2000;
export const MAX_SCENE_BYTES = 8 * 1024 * 1024;

const finiteNumber = z.number().finite();

/**
 * Objet Fabric : `type` suffit à router le rendu, le reste est opaque.
 * `passthrough` conserve les propriétés inconnues — indispensable, sinon un
 * canvas relu perdrait les ombres, clipPaths et objets custom du client.
 */
export const fabricObjectSchema = z
  .object({
    type: z.string().min(1).max(64),
  })
  .passthrough();

export const sceneSchema = z
  .object({
    version: z.string().regex(/^5\.3\./, "Le scene graph doit être en Fabric 5.3.x"),
    objects: z.array(fabricObjectSchema).max(5000),
    background: z.union([z.string(), z.record(z.unknown())]).optional(),
    backgroundImage: z.record(z.unknown()).nullish(),
  })
  .passthrough();

export const pageElementSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(["LINK", "BUTTON_WHATSAPP", "VIDEO", "AUDIO", "QR", "EMBED"]),
  label: z.string().max(160).optional(),
  config: z.record(z.unknown()).default({}),
  // Coordonnées normalisées : une valeur hors [0,1] est un bug client, pas
  // une préférence. On refuse plutôt que de corriger silencieusement.
  x: finiteNumber.min(0).max(1),
  y: finiteNumber.min(0).max(1),
  width: finiteNumber.gt(0).max(1),
  height: finiteNumber.gt(0).max(1),
  rotation: finiteNumber.min(-360).max(360).default(0),
  opacity: finiteNumber.min(0).max(1).default(1),
  zIndex: z.number().int().default(0),
  visible: z.boolean().default(true),
  targetPageId: z.string().min(1).max(64).nullable().optional(),
  qrCodeId: z.string().min(1).max(64).nullable().optional(),
});

export const canvasPageSchema = z
  .object({
    id: z.string().min(1).max(64),
    position: z.number().int().min(0).max(MAX_PAGES_PER_PROJECT - 1),
    name: z.string().max(160).nullable().optional(),
    widthPx: z.number().int().min(200).max(20000),
    heightPx: z.number().int().min(200).max(20000),
    dpi: z.number().int().min(36).max(1200).default(300),
    role: z
      .enum(["COVER", "INSIDE_COVER", "CONTENT", "SPREAD", "BACK_COVER"])
      .default("CONTENT"),
    bleedMm: finiteNumber.min(0).max(20).default(3),
    safeMm: finiteNumber.min(0).max(40).default(5),
    canvasJson: sceneSchema,
  })
  .refine((page) => page.safeMm * 2 < Math.min(page.widthPx, page.heightPx), {
    message: "La marge de sécurité est plus large que la page.",
    path: ["safeMm"],
  });

export const saveCanvasPayloadSchema = z.object({
  /** Révision vue par le client. Le serveur refuse tout ce qui n'est pas à jour. */
  revision: z.number().int().nonnegative(),
  pages: z.array(canvasPageSchema).min(1).max(MAX_PAGES_PER_PROJECT),
  elements: z.array(pageElementSchema.extend({ pageId: z.string().min(1) })).max(MAX_ELEMENTS_PER_PROJECT).default([]),
  settings: z.record(z.unknown()).optional(),
});

export type SaveCanvasPayload = z.infer<typeof saveCanvasPayloadSchema>;
export type CanvasPageInput = z.infer<typeof canvasPageSchema>;
export type PageElementInput = z.infer<typeof pageElementSchema>;

/** Document vide, utilisé à la création d'un projet. */
export function emptyScene(): { version: typeof SCENE_VERSION; objects: [] } {
  return { version: SCENE_VERSION, objects: [] };
}

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

export interface ValidationResult<T> {
  readonly ok: boolean;
  readonly data: T | null;
  readonly issues: readonly ValidationIssue[];
}

/**
 * Valide un payload d'autosave avec des messages exploitables côté UI.
 * `safeParse` seul renvoie une structure que le client ne peut pas afficher.
 */
export function validateSavePayload(input: unknown): ValidationResult<SaveCanvasPayload> {
  const parsed = saveCanvasPayloadSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      data: null,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    };
  }

  const positions = parsed.data.pages.map((page) => page.position);
  if (new Set(positions).size !== positions.length) {
    return {
      ok: false,
      data: null,
      issues: [{ path: "pages.position", message: "Deux pages partagent la même position." }],
    };
  }

  // Ordre dense 0..n-1 : un trou dans la numérotation casse le mode livre,
  // qui calcule les paires à partir de l'index.
  const sorted = [...positions].sort((a, b) => a - b);
  const hasGap = sorted.some((position, index) => position !== index);
  if (hasGap) {
    return {
      ok: false,
      data: null,
      issues: [
        {
          path: "pages.position",
          message: "Les positions doivent former une suite continue à partir de 0.",
        },
      ],
    };
  }

  const elementPageIds = new Set(parsed.data.pages.map((page) => page.id));
  const orphan = parsed.data.elements.find((element) => !elementPageIds.has(element.pageId));
  if (orphan) {
    return {
      ok: false,
      data: null,
      issues: [
        {
          path: "elements.pageId",
          message: `L'élément ${orphan.id} référence une page absente du document.`,
        },
      ],
    };
  }

  const bytes = new TextEncoder().encode(JSON.stringify(parsed.data)).byteLength;
  if (bytes > MAX_SCENE_BYTES) {
    return {
      ok: false,
      data: null,
      issues: [
        {
          path: "$",
          message: `Document trop volumineux (${Math.round(bytes / 1024)} Ko > ${MAX_SCENE_BYTES / 1024} Ko).`,
        },
      ],
    };
  }

  return { ok: true, data: parsed.data, issues: [] };
}
