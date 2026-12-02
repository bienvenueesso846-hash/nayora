"use client";

/**
 * Éditeur — orchestration, pas rendu.
 *
 * Ce composant ne dessine aucun objet : Fabric le fait. Il gère trois choses
 * et rien d'autre — la sélection de page, l'historique local (undo/redo) et
 * la persistance. Toute la géométrie vit dans le domaine, testée à part.
 */

import { fabric } from "fabric";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CanvasStage } from "@/components/editor/CanvasStage";
import {
  DEFAULT_BRAND,
  type BrandTokens,
} from "@/modules/brand/domain/brand-tokens";
import {
  PropertyPanel,
  type SelectionStyle,
  type StylePatch,
  type TextAlign,
} from "@/components/editor/PropertyPanel";
import { useAutosave } from "@/hooks/use-autosave";
import { exportProjectPdf } from "@/lib/pdf/client-export";
import { cn } from "@/lib/utils";
import {
  ELEMENT_PRESETS,
  INSERTABLE_KINDS,
  defaultConfig,
  fromNormalizedBounds,
  toNormalizedBounds,
  validateElement,
  type ElementKind,
} from "@/modules/editor/domain/interactive-element";

export interface EditorPage {
  id: string;
  position: number;
  name: string | null;
  role: "COVER" | "INSIDE_COVER" | "CONTENT" | "SPREAD" | "BACK_COVER";
  widthPx: number;
  heightPx: number;
  dpi: number;
  bleedMm: number;
  safeMm: number;
  backgroundColor: string;
  scene: unknown;
}

/** Élément interactif persisté — coordonnées normalisées 0..1. */
export interface EditorElement {
  id: string;
  pageId: string;
  kind: ElementKind;
  label: string | null;
  config: Record<string, unknown>;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  zIndex: number;
  visible: boolean;
}

interface SavePageBody {
  id: string;
  position: number;
  name: string | null;
  role: EditorPage["role"];
  widthPx: number;
  heightPx: number;
  dpi: number;
  bleedMm: number;
  safeMm: number;
  canvasJson: unknown;
}

interface SavePayload {
  pages: SavePageBody[];
  elements: EditorElement[];
}

export interface EditorShellProps {
  orgSlug: string;
  project: { id: string; title: string; revision: number };
  initialPages: EditorPage[];
  initialElements?: EditorElement[];
  /** Jetons du brand kit par défaut ; repli neutre s'il n'y en a pas. */
  brand?: BrandTokens;
  initialPublicId: string | null;
}

const HISTORY_LIMIT = 30;

/** Marque une projection Fabric comme représentante d'un élément persisté. */
type ProjectedObject = fabric.Object & { elementId?: string };

/** Identifiant stable d'un objet, pour le panneau de calques. */
type LayeredObject = fabric.Object & { layerId?: string; text?: string };

function layerKey(object: fabric.Object, index: number): string {
  return (object as LayeredObject).layerId ?? `idx-${index}`;
}

function describeLayer(object: fabric.Object): string {
  const typed = object as LayeredObject;
  if ((object as ProjectedObject).elementId) return "Élément interactif";
  if (typeof typed.text === "string" && typed.text.trim()) {
    const label = typed.text.trim().replace(/\s+/g, " ");
    return label.length > 22 ? `${label.slice(0, 22)}…` : label;
  }
  if (object.type === "rect") return "Forme";
  if (object.type === "ellipse") return "Cercle";
  if (object.type === "image") return "Image";
  if (object.type === "textbox") return "Texte";
  return object.type ?? "Objet";
}

const KIND_BUTTON_LABEL: Record<ElementKind, string> = {
  QR: "QR code",
  BUTTON_WHATSAPP: "WhatsApp",
  LINK: "Lien",
  VIDEO: "Vidéo",
  AUDIO: "Audio",
  EMBED: "Intégrer",
};

export function EditorShell({
  orgSlug,
  project,
  initialPages,
  initialElements = [],
  brand = DEFAULT_BRAND,
  initialPublicId,
}: EditorShellProps) {
  const [pages, setPages] = useState<EditorPage[]>(initialPages);
  const [activeId, setActiveId] = useState(initialPages[0]?.id ?? "");
  const [publicId, setPublicId] = useState<string | null>(initialPublicId);
  const [publishing, setPublishing] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  /** Force le rendu de l'inspecteur quand un record change hors state React. */
  const [, setDraftTick] = useState(0);
  /** Instantané de l'objet sélectionné, pour le panneau de propriétés. */
  const [selectionStyle, setSelectionStyle] = useState<SelectionStyle | null>(null);
  /** Instantané de la pile d'objets, pour le panneau de calques. */
  const [layers, setLayers] = useState<Array<{ key: string; label: string; active: boolean }>>([]);

  const canvasRef = useRef<fabric.Canvas | null>(null);
  const revisionRef = useRef(project.revision);
  /** Scènes modifiées, hors state React : un canvas ne se re-render pas. */
  const scenesRef = useRef<Record<string, unknown>>(
    Object.fromEntries(initialPages.map((page) => [page.id, page.scene])),
  );
  const historyRef = useRef<{ stack: unknown[]; index: number }>({ stack: [], index: -1 });
  /**
   * Les éléments interactifs ne vivent pas dans le scene graph : ils ont leur
   * propre ref, indexée par identifiant stable. Une page quittée puis rouverte
   * retrouve ses CTA sans dépendre de la sérialisation Fabric.
   */
  /** Permet à `commit` de rafraîchir les calques sans dépendre de l'ordre. */
  const refreshLayersRef = useRef<() => void>(() => {});
  const elementsRef = useRef<Record<string, EditorElement>>(
    Object.fromEntries(initialElements.map((element) => [element.id, element])),
  );

  const activePage = pages.find((page) => page.id === activeId) ?? pages[0];
  const selectedElement = selectedElementId ? elementsRef.current[selectedElementId] : undefined;
  const elementIssues = selectedElement
    ? validateElement(selectedElement.kind, {
        label: selectedElement.label ?? "",
        config: selectedElement.config,
      })
    : [];

  const buildPayload = useCallback(
    (list: EditorPage[]): SavePayload => {
      const pageIds = new Set(list.map((page) => page.id));
      return {
        pages: list.map((page, index) => ({
          id: page.id,
          position: index,
          name: page.name,
          role: page.role,
          widthPx: page.widthPx,
          heightPx: page.heightPx,
          dpi: page.dpi,
          bleedMm: page.bleedMm,
          safeMm: page.safeMm,
          canvasJson: scenesRef.current[page.id] ?? page.scene,
        })),
        // Une page supprimée emporte ses éléments : les renvoyer créerait une
        // violation de clé étrangère côté base.
        elements: Object.values(elementsRef.current).filter((element) => pageIds.has(element.pageId)),
      };
    },
    [],
  );

  const save = useCallback(
    async (payload: SavePayload, signal: AbortSignal) => {
      const response = await fetch(`/api/projects/${project.id}/canvas`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        signal,
        body: JSON.stringify({ revision: revisionRef.current, payload }),
      });

      if (response.status === 409) {
        const error = new Error("conflict") as Error & { status: number };
        error.status = 409;
        throw error;
      }
      if (!response.ok) throw new Error(`save_failed_${response.status}`);

      const data = (await response.json()) as { revision: number };
      revisionRef.current = data.revision;
      return { revision: data.revision };
    },
    [project.id],
  );

  const autosave = useAutosave<SavePayload>({
    initialRevision: project.revision,
    save,
    delayMs: 1_500,
    onConflict: () => setNotice("Une autre session a modifié ce document. Rechargez la page."),
    onError: () => setNotice("Sauvegarde impossible. Vos modifications restent à l'écran."),
  });

  const schedule = useCallback(
    (list: EditorPage[]) => {
      autosave.schedule(buildPayload(list));
    },
    [autosave, buildPayload],
  );

  // --- Éléments interactifs -------------------------------------------------

  /**
   * Dessine un élément persisté dans Fabric.
   *
   * `excludeFromExport` est essentiel : sans lui, la pastille entrerait dans le
   * JSON de scène et le lecteur afficherait deux fois le même bouton — une fois
   * rastérisé dans le PDF, une fois en overlay cliquable.
   */
  const buildProjection = useCallback((record: EditorElement) => {
    const preset = ELEMENT_PRESETS[record.kind];
    const page = pages.find((item) => item.id === record.pageId);
    if (!page) return null;

    const bounds = fromNormalizedBounds(record, page);
    const label = record.label ?? preset.label;
    const fontSize = Math.max(12, Math.min(34, bounds.height * 0.24));

    const plate = new fabric.Rect({
      left: 0,
      top: 0,
      width: bounds.width,
      height: bounds.height,
      rx: Math.min(18, bounds.height / 4),
      ry: Math.min(18, bounds.height / 4),
      fill: preset.fill,
      stroke: "#C6A15B",
      strokeWidth: 2,
      strokeDashArray: [8, 6],
    });

    const glyph = new fabric.Text(preset.glyph, {
      left: Math.min(14, bounds.height * 0.2),
      top: bounds.height / 2,
      originY: "center",
      fontSize: Math.min(bounds.height * 0.42, 52),
      fontFamily: "Georgia",
      fill: preset.ink,
    });

    const caption = new fabric.Textbox(label, {
      left: Math.min(14, bounds.height * 0.2) + Math.min(bounds.height * 0.42, 52) * 1.1,
      top: bounds.height / 2,
      originY: "center",
      width: Math.max(40, bounds.width - Math.min(bounds.height * 0.42, 52) * 1.1 - 40),
      fontSize,
      lineHeight: 1.15,
      fontFamily: brand.bodyFont,
      fill: preset.ink,
    });

    const group = new fabric.Group([plate, glyph, caption], {
      lockRotation: true,
      excludeFromExport: true,
      subTargetCheck: false,
      transparentCorners: false,
      cornerColor: "#C6A15B",
      borderColor: "#C6A15B",
      cornerSize: 10,
      hoverCursor: "move",
    });

    // Après construction : passer left/top dans les options ferait recalculer
    // la boîte du groupe et décalerait les enfants.
    group.set({ left: bounds.left, top: bounds.top });
    group.setCoords();

    const projected = group as ProjectedObject & { id?: string };
    projected.elementId = record.id;
    projected.id = record.id;

    return group;
  }, [brand.bodyFont, pages]);

  /** Redessine toutes les projections de la page — jamais plus, jamais moins. */
  const syncProjections = useCallback(
    (canvas: fabric.Canvas, pageId: string) => {
      const stale = canvas
        .getObjects()
        .filter((object) => typeof (object as ProjectedObject).elementId === "string");
      if (stale.length > 0) canvas.remove(...stale);

      const records = Object.values(elementsRef.current)
        .filter((element) => element.pageId === pageId && element.visible)
        .sort((a, b) => a.zIndex - b.zIndex);

      for (const record of records) {
        const projection = buildProjection(record);
        if (projection) canvas.add(projection);
      }
      canvas.requestRenderAll();
    },
    [buildProjection],
  );

  /**
   * Relit la géométrie après un déplacement. La projection est la seule à
   * connaître la position réelle ; le record ne fait que la mémoriser.
   */
  const captureGeometry = useCallback((canvas: fabric.Canvas, page: EditorPage) => {
    for (const object of canvas.getObjects()) {
      const target = object as ProjectedObject;
      if (typeof target.elementId !== "string") continue;
      const record = elementsRef.current[target.elementId];
      if (!record) continue;

      const width = (target.width ?? 0) * (target.scaleX ?? 1);
      const height = (target.height ?? 0) * (target.scaleY ?? 1);
      const bounds = toNormalizedBounds(
        { left: target.left ?? 0, top: target.top ?? 0, width, height },
        page,
      );
      elementsRef.current[record.id] = {
        ...record,
        ...bounds,
        opacity: target.opacity ?? 1,
      };
    }
  }, []);

  /** Enregistre la scène courante, alimente l'historique, planifie la sauvegarde. */
  const commit = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activePage) return;

    captureGeometry(canvas, activePage);

    const scene = { ...(canvas.toJSON() as Record<string, unknown>), version: "5.3.0" };
    scenesRef.current[activePage.id] = scene;

    const history = historyRef.current;
    history.stack = history.stack.slice(0, history.index + 1);
    history.stack.push(scene);
    if (history.stack.length > HISTORY_LIMIT) history.stack.shift();
    history.index = history.stack.length - 1;

    refreshLayersRef.current();
    schedule(pages);
  }, [activePage, captureGeometry, pages, schedule]);

  // --- Propriétés de l'objet sélectionné -------------------------------------

  /**
   * Photographie l'objet actif. Fabric autorise `fill` à être un motif ou un
   * dégradé : on ne transmet au panneau qu'une couleur exploitable, sinon un
   * `<input type="color">` recevrait une valeur qu'il ne sait pas afficher.
   */
  const readSelectionStyle = useCallback((canvas: fabric.Canvas): SelectionStyle | null => {
    const object = canvas.getActiveObject();
    if (!object) return null;

    const typed = object as fabric.Object & {
      text?: string;
      fontFamily?: string;
      fontSize?: number;
      textAlign?: string;
      fontWeight?: string;
      fontStyle?: string;
      fill?: unknown;
      stroke?: unknown;
      strokeWidth?: number;
      opacity?: number;
      angle?: number;
      lockMovementX?: boolean;
      elementId?: string;
    };

    const kind =
      typed.elementId !== undefined
        ? "other"
        : typeof typed.text === "string"
          ? "text"
          : object.type === "image"
            ? "image"
            : object.type === "rect" || object.type === "ellipse"
              ? "shape"
              : "other";

    return {
      kind,
      fill: typeof typed.fill === "string" ? typed.fill : "#C6A15B",
      stroke: typeof typed.stroke === "string" ? typed.stroke : "#C6A15B",
      strokeWidth: typed.strokeWidth ?? 0,
      opacity: typed.opacity ?? 1,
      fontSize: typed.fontSize ?? 24,
      fontFamily: typed.fontFamily ?? "Inter",
      textAlign: (typed.textAlign as TextAlign | undefined) ?? "left",
      bold: typed.fontWeight === "bold",
      italic: typed.fontStyle === "italic",
      angle: typed.angle ?? 0,
      locked: Boolean(typed.lockMovementX),
    };
  }, []);

  /**
   * Applique un changement de style à l'objet actif.
   *
   * Le verrouillage passe par les quatre drapeaux de Fabric plutôt que par un
   * état maison : c'est le moteur qui doit refuser le déplacement, pas
   * l'interface qui doit le défaire après coup.
   */
  const applyStyle = useCallback(
    (patch: StylePatch) => {
      const canvas = canvasRef.current;
      const target = canvas?.getActiveObject();
      if (!canvas || !target) return;

      const next: Record<string, unknown> = {};
      if (patch.fill !== undefined) next.fill = patch.fill;
      if (patch.stroke !== undefined) next.stroke = patch.stroke;
      if (patch.strokeWidth !== undefined) next.strokeWidth = patch.strokeWidth;
      if (patch.opacity !== undefined) next.opacity = patch.opacity;
      if (patch.angle !== undefined) next.angle = patch.angle;
      if (patch.fontSize !== undefined) next.fontSize = patch.fontSize;
      if (patch.fontFamily !== undefined) next.fontFamily = patch.fontFamily;
      if (patch.textAlign !== undefined) next.textAlign = patch.textAlign;
      if (patch.bold !== undefined) next.fontWeight = patch.bold ? "bold" : "normal";
      if (patch.italic !== undefined) next.fontStyle = patch.italic ? "italic" : "normal";
      if (patch.locked !== undefined) {
        next.lockMovementX = patch.locked;
        next.lockMovementY = patch.locked;
        next.lockScalingX = patch.locked;
        next.lockScalingY = patch.locked;
        next.lockRotation = patch.locked;
        next.hasControls = !patch.locked;
      }

      target.set(next);
      target.setCoords();
      canvas.requestRenderAll();
      setSelectionStyle(readSelectionStyle(canvas));
      commit();
    },
    [commit, readSelectionStyle],
  );


  const addShape = useCallback(
    (kind: "rect" | "ellipse") => {
      const canvas = canvasRef.current;
      if (!canvas || !activePage) return;

      const size = Math.round(Math.min(activePage.widthPx, activePage.heightPx) * 0.22);
      const base = {
        left: Math.round((activePage.widthPx - size) / 2),
        top: Math.round((activePage.heightPx - size) / 2),
        width: size,
        height: kind === "ellipse" ? size : Math.round(size * 0.62),
        fill: kind === "ellipse" ? brand.palette[0] : "rgba(198, 161, 91, 0.18)",
        stroke: "#C6A15B",
        strokeWidth: 4,
        selectable: true,
      };

      const shape =
        kind === "ellipse" ? new fabric.Ellipse(base) : new fabric.Rect({ ...base, rx: 12, ry: 12 });

      (shape as LayeredObject).layerId = globalThis.crypto.randomUUID();
      canvas.add(shape);
      canvas.setActiveObject(shape);
      canvas.requestRenderAll();
      commit();
    },
    [activePage, brand.palette, commit],
  );

  /**
   * Ordre d'empilement. Fabric ne conserve pas d'index : l'ordre du tableau
   * `getObjects()` *est* le z-index. Déplacer un objet revient donc à changer
   * sa position dans ce tableau, ce que font ces quatre opérations.
   */
  const reorderLayer = useCallback(
    (action: "front" | "forward" | "backward" | "back") => {
      const canvas = canvasRef.current;
      const target = canvas?.getActiveObject();
      if (!canvas || !target) return;

      if (action === "front") canvas.bringToFront(target);
      else if (action === "forward") canvas.bringForward(target);
      else if (action === "backward") canvas.sendBackwards(target);
      else canvas.sendToBack(target);

      canvas.requestRenderAll();
      commit();
    },
    [commit],
  );

  const selectLayer = useCallback((key: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const found = canvas
      .getObjects()
      .map((object, index) => ({ object, index }))
      .find(({ object, index }) => layerKey(object, index) === key);
    if (found) {
      canvas.setActiveObject(found.object);
      canvas.requestRenderAll();
    }
  }, []);

  /** Rafraîchit la liste : le premier affiché est le plus haut dans la pile. */
  refreshLayersRef.current = () => {
    const live = canvasRef.current;
    if (!live) return;
    const selected = new Set(live.getActiveObjects());
    setLayers(
      live
        .getObjects()
        .map((object, index) => ({
          key: layerKey(object, index),
          label: describeLayer(object),
          active: selected.has(object),
        }))
        .reverse(),
    );
  };

  const refreshLayers = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const selected = new Set(canvas.getActiveObjects());
    setLayers(
      canvas
        .getObjects()
        .map((object, index) => ({
          key: layerKey(object, index),
          label: describeLayer(object),
          active: selected.has(object),
        }))
        .reverse(),
    );
  }, []);


  // --- Outils ---------------------------------------------------------------

  const addText = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activePage) return;
    const text = new fabric.Textbox("Votre texte", {
      left: 220,
      top: 320,
      width: Math.min(1600, activePage.widthPx - 440),
      fontSize: 72,
      fontFamily: brand.bodyFont,
      fill: brand.palette[1] ?? "#0C0E13",
      lineHeight: 1.25,
    });
    (text as LayeredObject).layerId = globalThis.crypto.randomUUID();
    canvas.add(text);
    canvas.setActiveObject(text);
    canvas.requestRenderAll();
    commit();
  }, [activePage, brand.bodyFont, brand.palette, commit]);

  const addRule = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activePage) return;
    const rule = new fabric.Rect({
      left: 220,
      top: 700,
      width: 240,
      height: 8,
      fill: "#C6A15B",
      selectable: true,
    });
    (rule as LayeredObject).layerId = globalThis.crypto.randomUUID();
    canvas.add(rule);
    canvas.setActiveObject(rule);
    canvas.requestRenderAll();
    commit();
  }, [activePage, commit]);

  const uploadImage = useCallback(
    async (file: File) => {
      const canvas = canvasRef.current;
      if (!canvas || !activePage) return;
      setNotice("Import de l'image…");

      const form = new FormData();
      form.append("file", file);

      const response = await fetch(`/api/projects/${project.id}/assets`, {
        method: "POST",
        body: form,
      });

      if (!response.ok) {
        setNotice("Format non supporté ou fichier trop volumineux (15 Mo max).");
        return;
      }

      const data = (await response.json()) as { asset: { url: string } };
      fabric.Image.fromURL(data.asset.url, (image) => {
        const maxWidth = activePage.widthPx * 0.6;
        if ((image.width ?? maxWidth) > maxWidth) image.scaleToWidth(maxWidth);
        image.set({ left: 300, top: 400 });
        canvas.add(image);
        canvas.setActiveObject(image);
        canvas.requestRenderAll();
        commit();
      });
      setNotice(null);
    },
    [activePage, commit, project.id],
  );

  // --- Mutation des éléments interactifs ------------------------------------

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activePage) return;
    syncProjections(canvas, activePage.id);
  }, [activePage, syncProjections]);

  const addElement = useCallback(
    (kind: ElementKind) => {
      const canvas = canvasRef.current;
      if (!canvas || !activePage) return;

      const preset = ELEMENT_PRESETS[kind];
      const width = Math.min(preset.widthPx, activePage.widthPx * 0.9);
      const height = Math.min(preset.heightPx, activePage.heightPx * 0.9);

      // Décalage en cascade : deux clics successifs ne superposent pas deux
      // boutons identiques, l'utilisateur n'aurait aucun moyen de les distinguer.
      const existing = Object.values(elementsRef.current).filter(
        (element) => element.pageId === activePage.id,
      );
      const offset = (existing.length % 6) * 28;
      const left = Math.min(
        Math.max((activePage.widthPx - width) / 2 + offset, 0),
        Math.max(0, activePage.widthPx - width),
      );
      const top = Math.min(
        Math.max((activePage.heightPx - height) / 2 + offset, 0),
        Math.max(0, activePage.heightPx - height),
      );

      const bounds = toNormalizedBounds(
        { left, top, width, height },
        { widthPx: activePage.widthPx, heightPx: activePage.heightPx },
      );

      const record: EditorElement = {
        id: `el_${globalThis.crypto.randomUUID()}`,
        pageId: activePage.id,
        kind,
        label: preset.label,
        config: defaultConfig(kind),
        ...bounds,
        rotation: 0,
        opacity: 1,
        zIndex: existing.reduce((max, element) => Math.max(max, element.zIndex), 0) + 1,
        visible: true,
      };

      elementsRef.current[record.id] = record;
      syncProjections(canvas, activePage.id);

      const target = canvas
        .getObjects()
        .find((object) => (object as ProjectedObject).elementId === record.id);
      if (target) {
        canvas.setActiveObject(target);
        canvas.requestRenderAll();
      }

      setSelectedElementId(record.id);
      commit();
    },
    [activePage, commit, syncProjections],
  );

  const patchElement = useCallback(
    (patch: Partial<Pick<EditorElement, "label" | "config">>) => {
      if (!selectedElementId) return;
      const record = elementsRef.current[selectedElementId];
      if (!record) return;

      elementsRef.current[record.id] = { ...record, ...patch };
      redraw();
      // Le champ est contrôlé par le record : sans ce re-rendu, la saisie
      // n'apparaîtrait pas dans l'inspecteur (Fabric ne pilote pas React).
      setDraftTick((tick) => tick + 1);
      commit();
    },
    [commit, redraw, selectedElementId],
  );

  const removeElement = useCallback(() => {
    if (!selectedElementId) return;
    const record = elementsRef.current[selectedElementId];
    if (!record) return;
    delete elementsRef.current[record.id];
    setSelectedElementId(null);
    redraw();
    commit();
  }, [commit, redraw, selectedElementId]);

  // --- Pages ----------------------------------------------------------------

  const refreshRevision = useCallback((revision?: number) => {
    if (typeof revision === "number") {
      revisionRef.current = revision;
      autosave.acceptRevision(revision);
    }
  }, [autosave]);

  const addPage = useCallback(async () => {
    const response = await fetch(`/api/projects/${project.id}/pages`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: "CONTENT" }),
    });
    if (!response.ok) {
      setNotice("Impossible d'ajouter une page.");
      return;
    }
    const data = (await response.json()) as {
      page: Omit<EditorPage, "scene"> & { canvasJson: unknown };
      revision?: number;
    };
    const page: EditorPage = { ...data.page, scene: data.page.canvasJson };
    scenesRef.current[page.id] = page.scene;
    setPages((current) => [...current, page]);
    setActiveId(page.id);
    refreshRevision(data.revision);
  }, [project.id, refreshRevision]);

  const deletePage = useCallback(
    async (pageId: string) => {
      if (pages.length <= 1) {
        setNotice("Un cahier doit conserver au moins une page.");
        return;
      }
      const response = await fetch(
        `/api/projects/${project.id}/pages?pageId=${encodeURIComponent(pageId)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        setNotice("Suppression impossible.");
        return;
      }
      const data = (await response.json()) as { revision?: number };
      const next = pages.filter((page) => page.id !== pageId).map((page, index) => ({
        ...page,
        position: index,
      }));
      setPages(next);
      setActiveId((current) => (current === pageId ? next[0]?.id ?? "" : current));
      refreshRevision(data.revision);
    },
    [pages, project.id, refreshRevision],
  );

  const movePage = useCallback(
    (pageId: string, direction: -1 | 1) => {
      const index = pages.findIndex((page) => page.id === pageId);
      const target = index + direction;
      if (index === -1 || target < 0 || target >= pages.length) return;
      const next = [...pages];
      const [item] = next.splice(index, 1);
      if (!item) return;
      next.splice(target, 0, item);
      const reindexed = next.map((page, position) => ({ ...page, position }));
      setPages(reindexed);
      schedule(reindexed);
    },
    [pages, schedule],
  );

  // --- Historique -----------------------------------------------------------

  const applyHistory = useCallback(
    (index: number) => {
      const canvas = canvasRef.current;
      const history = historyRef.current;
      const scene = history.stack[index];
      if (!canvas || scene === undefined) return;
      history.index = index;
      scenesRef.current[activeId] = scene;
      canvas.loadFromJSON(scene, () => {
        // `loadFromJSON` vide la scène : les projections d'éléments doivent
        // être redessinées, sinon un simple undo les ferait disparaître.
        if (canvasRef.current) syncProjections(canvasRef.current, activeId);
        canvas.requestRenderAll();
      });
      schedule(pages);
    },
    [activeId, pages, schedule, syncProjections],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }

      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "z") {
        event.preventDefault();
        const history = historyRef.current;
        if (event.shiftKey) {
          if (history.index < history.stack.length - 1) applyHistory(history.index + 1);
        } else if (history.index > 0) {
          applyHistory(history.index - 1);
        }
        return;
      }

      if ((event.key === "Delete" || event.key === "Backspace") && canvasRef.current) {
        const canvas = canvasRef.current;
        const active = canvas.getActiveObjects();
        if (active.length > 0) {
          event.preventDefault();
          active.forEach((object) => {
            // Supprimer la projection sans supprimer le record recréerait
            // l'élément au prochain rendu : les deux meurent ensemble.
            const elementId = (object as ProjectedObject).elementId;
            if (elementId) delete elementsRef.current[elementId];
            canvas.remove(object);
          });
          canvas.discardActiveObject();
          setSelectedElementId(null);
          canvas.requestRenderAll();
          commit();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [applyHistory, commit]);

  // --- Actions serveur ------------------------------------------------------

  const publish = useCallback(async () => {
    setPublishing(true);
    setNotice(null);
    try {
      await autosave.flush();
      const response = await fetch(`/api/projects/${project.id}/publish`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ visibility: "PUBLIC_EMBED", allowDownload: false }),
      });
      const data = (await response.json()) as { publicId?: string; revision?: number; error?: string };
      if (!response.ok || !data.publicId) {
        setNotice(data.error === "empty_project" ? "Le document est vide." : "Publication impossible.");
        return;
      }
      setPublicId(data.publicId);
      refreshRevision(data.revision);
      setNotice("Publication en ligne.");
    } finally {
      setPublishing(false);
    }
  }, [autosave, project.id, refreshRevision]);

  const exportPdf = useCallback(
    async (mode: "print" | "web") => {
      setExporting(mode);
      try {
        await autosave.flush();
        await exportProjectPdf(
          pages.map((page) => ({
            id: page.id,
            widthPx: page.widthPx,
            heightPx: page.heightPx,
            dpi: page.dpi,
            backgroundColor: page.backgroundColor,
            scene: scenesRef.current[page.id] ?? page.scene,
          })),
          { title: project.title, mode },
        );
        setNotice(`Export ${mode === "print" ? "print 300 DPI" : "web"} téléchargé.`);
      } catch (error) {
        console.error(error);
        setNotice("Export impossible. Réessayez.");
      } finally {
        setExporting(null);
      }
    },
    [autosave, pages, project.title],
  );

  const shareUrl =
    publicId && typeof window !== "undefined" ? `${window.location.origin}/v/${publicId}` : null;

  return (
    <div className="flex h-screen flex-col bg-ink-950">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href={`/${orgSlug}/projets`}
            className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-paper-200/50 hover:text-paper-100"
          >
            ← Projets
          </Link>
          <div className="h-4 w-px bg-white/10" />
          <p className="truncate text-body font-medium text-paper-50">{project.title}</p>
          <SaveBadge state={autosave.state} />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportPdf("web")}
            disabled={exporting !== null}
            className="rounded px-3 py-1.5 text-caption text-paper-200/70 transition-colors hover:bg-white/10 hover:text-paper-50 disabled:opacity-40"
          >
            {exporting === "web" ? "Export…" : "PDF web"}
          </button>
          <button
            type="button"
            onClick={() => exportPdf("print")}
            disabled={exporting !== null}
            className="rounded px-3 py-1.5 text-caption text-paper-200/70 transition-colors hover:bg-white/10 hover:text-paper-50 disabled:opacity-40"
          >
            {exporting === "print" ? "Rendu…" : "PDF print"}
          </button>
          <button
            type="button"
            onClick={publish}
            disabled={publishing}
            className="nayora-button-brass h-8 px-3 text-caption"
          >
            {publishing ? "Publication…" : publicId ? "Republier" : "Publier"}
          </button>
        </div>
      </header>

      {notice ? (
        <div className="flex items-center justify-between border-b border-brass-500/20 bg-brass-500/10 px-4 py-1.5">
          <p className="text-caption text-brass-200">{notice}</p>
          <button type="button" onClick={() => setNotice(null)} className="text-caption text-brass-200/60">
            ✕
          </button>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1">
        {/* Pages */}
        <aside className="flex w-[188px] shrink-0 flex-col border-r border-white/10">
          <div className="flex items-center justify-between px-3 py-2">
            <span className="font-mono text-[0.55rem] uppercase tracking-[0.14em] text-paper-200/40">
              Pages · {pages.length}
            </span>
            <button
              type="button"
              onClick={addPage}
              className="grid h-6 w-6 place-items-center rounded border border-white/15 text-paper-100 hover:bg-white/10"
              aria-label="Ajouter une page"
            >
              +
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {pages.map((page, index) => (
              <div
                key={page.id}
                className={cn(
                  "group mb-1 rounded border px-2 py-1.5 transition-colors",
                  page.id === activeId
                    ? "border-brass-500/50 bg-brass-500/10"
                    : "border-white/10 hover:border-white/25",
                )}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(page.id)}
                  className="flex w-full items-center gap-2 text-left"
                >
                  <span className="grid h-8 w-6 place-items-center rounded-sm bg-paper-100 font-mono text-[0.5rem] text-ink-600">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-caption text-paper-100">
                      {page.name ?? `Page ${index + 1}`}
                    </span>
                    <span className="block font-mono text-[0.5rem] uppercase tracking-[0.1em] text-paper-200/35">
                      {page.role.toLowerCase()}
                    </span>
                  </span>
                </button>
                <div className="mt-1 flex justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => movePage(page.id, -1)}
                    className="px-1 text-[0.6rem] text-paper-200/50 hover:text-paper-50"
                    aria-label="Monter"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => movePage(page.id, 1)}
                    className="px-1 text-[0.6rem] text-paper-200/50 hover:text-paper-50"
                    aria-label="Descendre"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePage(page.id)}
                    className="px-1 text-[0.6rem] text-paper-200/50 hover:text-signal-danger"
                    aria-label="Supprimer"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Canvas */}
        <div className="min-w-0 flex-1">
          {activePage ? (
            <CanvasStage
              key={activePage.id}
              page={{
                id: activePage.id,
                widthPx: activePage.widthPx,
                heightPx: activePage.heightPx,
                bleedMm: activePage.bleedMm,
                safeMm: activePage.safeMm,
                scene: scenesRef.current[activePage.id] ?? activePage.scene,
              }}
              dpi={activePage.dpi}
              onReady={(canvas) => {
                canvasRef.current = canvas;
              }}
              onAfterLoad={(canvas) => {
                syncProjections(canvas, activePage.id);
                setSelectionStyle(null);
                refreshLayersRef.current();
              }}
              onSelectionChange={(ids) => {
                setSelectedElementId(ids.find((id) => elementsRef.current[id]) ?? null);
                if (canvasRef.current) setSelectionStyle(readSelectionStyle(canvasRef.current));
                refreshLayersRef.current();
              }}
              onSceneChange={commit}
            />
          ) : null}
        </div>

        {/* Inspecteur */}
        <aside className="flex w-[220px] shrink-0 flex-col gap-4 border-l border-white/10 p-3">
          <div>
            <p className="font-mono text-[0.55rem] uppercase tracking-[0.14em] text-paper-200/40">
              Insérer
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={addText}
                className="rounded border border-white/15 px-2 py-2 text-caption text-paper-100 hover:bg-white/10"
              >
                Texte
              </button>
              <button
                type="button"
                onClick={addRule}
                className="rounded border border-white/15 px-2 py-2 text-caption text-paper-100 hover:bg-white/10"
              >
                Filet
              </button>
              <button
                type="button"
                onClick={() => addShape("rect")}
                className="rounded border border-white/15 px-2 py-2 text-caption text-paper-100 hover:bg-white/10"
              >
                Rectangle
              </button>
              <button
                type="button"
                onClick={() => addShape("ellipse")}
                className="rounded border border-white/15 px-2 py-2 text-caption text-paper-100 hover:bg-white/10"
              >
                Cercle
              </button>
            </div>
            <label className="mt-1.5 block cursor-pointer rounded border border-white/15 px-2 py-2 text-center text-caption text-paper-100 hover:bg-white/10">
              Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadImage(file);
                  event.target.value = "";
                }}
              />
            </label>
          </div>

          <div className="h-px bg-white/10" />

          {/* Éléments interactifs : la pastille posée ici devient un CTA réel
              dans le lecteur public (overlay normalisé, pas une image). */}
          <div>
            <p className="font-mono text-[0.55rem] uppercase tracking-[0.14em] text-paper-200/40">
              Interactif
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {INSERTABLE_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => addElement(kind)}
                  className="rounded border border-brass-500/30 bg-brass-500/5 px-2 py-2 text-caption text-paper-100 hover:bg-brass-500/15"
                >
                  <span aria-hidden className="mr-1 text-brass-300">
                    {ELEMENT_PRESETS[kind].glyph}
                  </span>
                  {KIND_BUTTON_LABEL[kind]}
                </button>
              ))}
            </div>

            {selectedElement ? (
              <div className="mt-2 rounded border border-brass-500/40 bg-ink-900/60 p-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[0.5rem] uppercase tracking-[0.12em] text-brass-300">
                    {KIND_BUTTON_LABEL[selectedElement.kind]}
                  </span>
                  <button
                    type="button"
                    onClick={removeElement}
                    className="text-[0.6rem] text-paper-200/50 hover:text-signal-danger"
                    aria-label="Supprimer l'élément"
                  >
                    Supprimer
                  </button>
                </div>

                <label className="mt-2 block text-[0.6rem] text-paper-200/50">
                  Libellé
                  <input
                    type="text"
                    value={selectedElement.label ?? ""}
                    maxLength={80}
                    onChange={(event) => patchElement({ label: event.target.value })}
                    className="mt-0.5 w-full rounded border border-white/15 bg-ink-950 px-2 py-1 text-caption text-paper-100 outline-none focus:border-brass-500/60"
                  />
                </label>

                {selectedElement.kind === "QR" ? (
                  <p className="mt-2 text-[0.6rem] leading-relaxed text-paper-200/45">
                    Le QR encode l&apos;adresse publique du cahier, générée à la publication.
                  </p>
                ) : (
                  <label className="mt-2 block text-[0.6rem] text-paper-200/50">
                    {ELEMENT_PRESETS[selectedElement.kind].fieldLabel}
                    <input
                      type="text"
                      value={String(
                        selectedElement.kind === "BUTTON_WHATSAPP"
                          ? selectedElement.config.phone ?? ""
                          : selectedElement.config.url ?? "",
                      )}
                      placeholder={ELEMENT_PRESETS[selectedElement.kind].placeholder}
                      onChange={(event) =>
                        patchElement({
                          config:
                            selectedElement.kind === "BUTTON_WHATSAPP"
                              ? { ...selectedElement.config, phone: event.target.value }
                              : { ...selectedElement.config, url: event.target.value },
                        })
                      }
                      className="mt-0.5 w-full rounded border border-white/15 bg-ink-950 px-2 py-1 text-caption text-paper-100 outline-none focus:border-brass-500/60"
                    />
                  </label>
                )}

                {selectedElement.kind === "BUTTON_WHATSAPP" ? (
                  <label className="mt-2 block text-[0.6rem] text-paper-200/50">
                    Message pré-rempli
                    <textarea
                      value={String(selectedElement.config.message ?? "")}
                      maxLength={300}
                      rows={2}
                      onChange={(event) =>
                        patchElement({
                          config: { ...selectedElement.config, message: event.target.value },
                        })
                      }
                      className="mt-0.5 w-full resize-none rounded border border-white/15 bg-ink-950 px-2 py-1 text-caption text-paper-100 outline-none focus:border-brass-500/60"
                    />
                  </label>
                ) : null}

                {elementIssues.length > 0 ? (
                  <ul className="mt-2 space-y-1">
                    {elementIssues.map((issue) => (
                      <li key={`${issue.field}:${issue.message}`} className="text-[0.6rem] text-signal-danger">
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="h-px bg-white/10" />

          <PropertyPanel
            selection={selectionStyle}
            onChange={applyStyle}
            palette={brand.palette}
            fonts={brand.fonts}
          />

          <div className="h-px bg-white/10" />

          {/* Ordre d'empilement : le premier de la liste est le plus haut. */}
          <div>
            <p className="font-mono text-[0.55rem] uppercase tracking-[0.14em] text-paper-200/40">
              Calques
            </p>
            <div className="mt-2 grid grid-cols-4 gap-1">
              {([
                ["front", "1er"],
                ["forward", "Avant"],
                ["backward", "Arrière"],
                ["back", "Fond"],
              ] as const).map(([action, label]) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => reorderLayer(action)}
                  className="rounded border border-white/15 px-1 py-1.5 text-[0.6rem] text-paper-100 hover:bg-white/10"
                >
                  {label}
                </button>
              ))}
            </div>
            <ul className="mt-2 max-h-40 space-y-0.5 overflow-y-auto">
              {layers.length === 0 ? (
                <li className="px-1 text-[0.6rem] text-paper-200/35">Aucun objet sur cette page.</li>
              ) : (
                layers.map((layer) => (
                  <li key={layer.key}>
                    <button
                      type="button"
                      onClick={() => selectLayer(layer.key)}
                      className={cn(
                        "w-full truncate rounded px-2 py-1 text-left text-[0.65rem] transition-colors",
                        layer.active
                          ? "bg-brass-500/20 text-brass-200"
                          : "text-paper-200/60 hover:bg-white/5 hover:text-paper-100",
                      )}
                    >
                      {layer.label}
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="h-px bg-white/10" />

          <div>
            <p className="font-mono text-[0.55rem] uppercase tracking-[0.14em] text-paper-200/40">
              Page
            </p>
            <dl className="mt-2 space-y-1.5 text-caption">
              <div className="flex justify-between">
                <dt className="text-paper-200/40">Format</dt>
                <dd className="text-paper-100">
                  {Math.round(activePage?.widthPx ?? 0)} × {Math.round(activePage?.heightPx ?? 0)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-paper-200/40">Résolution</dt>
                <dd className="text-paper-100">{activePage?.dpi ?? 300} dpi</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-paper-200/40">Fond perdu</dt>
                <dd className="text-paper-100">{activePage?.bleedMm ?? 3} mm</dd>
              </div>
            </dl>
          </div>

          <div className="h-px bg-white/10" />

          <div>
            <p className="font-mono text-[0.55rem] uppercase tracking-[0.14em] text-paper-200/40">
              Diffusion
            </p>
            {shareUrl ? (
              <div className="mt-2 space-y-2">
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block break-all rounded bg-white/5 px-2 py-1.5 font-mono text-[0.55rem] text-brass-300 hover:bg-white/10"
                >
                  {shareUrl}
                </a>
                <img
                  src={`/api/qr/${publicId}`}
                  alt="QR code de la publication"
                  className="h-24 w-24 rounded bg-white p-1"
                />
              </div>
            ) : (
              <p className="mt-2 text-[0.66rem] leading-relaxed text-paper-200/40">
                Publiez pour obtenir un lien feuilletable et son QR code.
              </p>
            )}
          </div>

          <p className="mt-auto font-mono text-[0.5rem] leading-relaxed tracking-[0.08em] text-paper-200/25">
            CTRL+Z annuler · SUPPR retirer · ESPACE déplacer
          </p>
        </aside>
      </div>
    </div>
  );
}

function SaveBadge({ state }: { state: ReturnType<typeof useAutosave>["state"] }) {
  const map: Record<string, { label: string; className: string }> = {
    idle: { label: "À jour", className: "text-paper-200/35" },
    dirty: { label: "Modifié", className: "text-brass-300" },
    saving: { label: "Enregistrement…", className: "text-brass-300" },
    saved: { label: "Enregistré", className: "text-signal-success" },
    conflict: { label: "Conflit", className: "text-signal-danger" },
    error: { label: "Erreur", className: "text-signal-danger" },
  };
  const item = map[state] ?? map.idle!;
  return (
    <span className={cn("font-mono text-[0.55rem] uppercase tracking-[0.12em]", item.className)}>
      {item.label}
    </span>
  );
}
