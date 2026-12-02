"use client";

/**
 * CanvasStage — hôte impératif de Fabric.js.
 *
 * Règle non négociable (ADR-02) : ce composant ne re-render JAMAIS pour cause
 * de mutation du document. React ne détient que le zoom, la sélection et
 * l'état de chargement ; le scene graph vit dans Fabric et n'en sort que par
 * `onSceneChange`, débouncé par l'autosave. Un canvas contrôlé par le state
 * React s'effondre au-delà de ~80 objets : chaque frappe reconstruirait la
 * scène entière.
 *
 * Le magnétisme est calculé ici mais vit dans `domain/snapping.ts` : le moteur
 * de rendu applique, il ne décide pas.
 */

import { fabric } from "fabric";
import { useCallback, useEffect, useRef, useState } from "react";
import { rect } from "@/modules/editor/domain/geometry";
import { computeSnap, type Guide } from "@/modules/editor/domain/snapping";

export interface CanvasPageModel {
  readonly id: string;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly safeMm: number;
  readonly bleedMm: number;
  /** Scene graph Fabric 5.3 sérialisé. */
  readonly scene: unknown;
}

export interface CanvasStageProps {
  readonly page: CanvasPageModel;
  readonly dpi?: number;
  readonly readOnly?: boolean;
  readonly className?: string;
  readonly onSceneChange?: (scene: unknown) => void;
  readonly onSelectionChange?: (ids: readonly string[]) => void;
  readonly onZoomChange?: (zoom: number) => void;
  readonly onReady?: (canvas: fabric.Canvas) => void;
  /**
   * Appelé après chaque chargement de scène. Les projections d'éléments
   * interactifs ne vivent pas dans le JSON Fabric : l'éditeur les redessine
   * ici, sinon elles disparaîtraient à chaque changement de page.
   */
  readonly onAfterLoad?: (canvas: fabric.Canvas) => void;
}

const MIN_ZOOM = 0.05;
const MAX_ZOOM = 4;
const FIT_PADDING = 56;
const GUIDE_COLOR = "#C6A15B";

export function CanvasStage({
  page,
  dpi = 300,
  readOnly = false,
  className,
  onSceneChange,
  onSelectionChange,
  onZoomChange,
  onReady,
  onAfterLoad,
}: CanvasStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<fabric.Canvas | null>(null);
  const guidesRef = useRef<fabric.Line[]>([]);
  const zoomRef = useRef(1);
  const spaceDownRef = useRef(false);
  const panningRef = useRef(false);
  const lastPanRef = useRef<{ x: number; y: number } | null>(null);

  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(true);

  // Le callback de post-chargement change à chaque rendu du parent ; passer par
  // une ref évite de relancer `loadFromJSON` (et donc de perdre la sélection)
  // chaque fois que l'inspecteur se redessine.
  const afterLoadRef = useRef<CanvasStageProps["onAfterLoad"]>(onAfterLoad);
  afterLoadRef.current = onAfterLoad;

  /** Applique un facteur de zoom en conservant les dimensions monde. */
  const applyZoom = useCallback((next: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const clamped = Math.min(Math.max(next, MIN_ZOOM), MAX_ZOOM);
    zoomRef.current = clamped;
    canvas.setDimensions({
      width: Math.round(page.widthPx * clamped),
      height: Math.round(page.heightPx * clamped),
    });
    canvas.setZoom(clamped);
    canvas.requestRenderAll();
    setZoom(clamped);
    onZoomChange?.(clamped);
  }, [page.widthPx, page.heightPx, onZoomChange]);

  const clearGuides = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || guidesRef.current.length === 0) return;
    canvas.remove(...guidesRef.current);
    guidesRef.current = [];
    canvas.requestRenderAll();
  }, []);

  const drawGuides = useCallback((guides: readonly Guide[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (guidesRef.current.length > 0) {
      canvas.remove(...guidesRef.current);
      guidesRef.current = [];
    }

    const scale = 1 / zoomRef.current;
    for (const guide of guides) {
      const points: [number, number, number, number] =
        guide.orientation === "vertical"
          ? [guide.position, guide.start, guide.position, guide.end]
          : [guide.start, guide.position, guide.end, guide.position];

      const line = new fabric.Line(points, {
        stroke: GUIDE_COLOR,
        strokeWidth: scale,
        selectable: false,
        evented: false,
        hoverCursor: "default",
        excludeFromExport: true,
        strokeDashArray: [4 * scale, 4 * scale],
        opacity: 0.9,
      });
      (line as fabric.Line & { isGuide?: boolean }).isGuide = true;
      canvas.add(line);
      guidesRef.current.push(line);
    }
    canvas.requestRenderAll();
  }, []);

  const fitToViewport = useCallback(() => {
    const host = hostRef.current;
    if (!host) return;
    const availableWidth = host.clientWidth - FIT_PADDING;
    const availableHeight = host.clientHeight - FIT_PADDING;
    if (availableWidth <= 0 || availableHeight <= 0) return;
    const factor = Math.min(availableWidth / page.widthPx, availableHeight / page.heightPx, 1);
    applyZoom(Number(factor.toFixed(4)));
  }, [applyZoom, page.widthPx, page.heightPx]);

  // --- Cycle de vie du canvas ------------------------------------------------
  useEffect(() => {
    const element = canvasElRef.current;
    if (!element) return;

    const canvas = new fabric.Canvas(element, {
      preserveObjectStacking: true,
      selection: true,
      backgroundColor: "#FCFAF6",
      // Le rendu doit rester net sur dalle Retina : Fabric gère le backing store.
      enableRetinaScaling: true,
      fireRightClick: true,
      stopContextMenu: true,
      uniformScaling: false,
    });
    canvasRef.current = canvas;

    canvas.on("object:moving", (event) => {
      const target = event.target;
      if (!target) return;

      const bounds = target.getBoundingRect(true, true);
      const moving = rect(bounds.left, bounds.top, bounds.width, bounds.height);
      const others = canvas
        .getObjects()
        .filter((object) => object !== target && !(object as fabric.Line & { isGuide?: boolean }).isGuide)
        .map((object, index) => {
          const box = object.getBoundingRect(true, true);
          return {
            id: `object_${index}`,
            rect: rect(box.left, box.top, box.width, box.height),
          };
        });

      const result = computeSnap(moving, others, {
        threshold: 8 / zoomRef.current,
        pageSize: { width: page.widthPx, height: page.heightPx },
      });

      if (result.dx !== 0 || result.dy !== 0) {
        // Une translation s'ajoute toujours à left/top, quel que soit l'angle.
        target.set({
          left: (target.left ?? 0) + result.dx,
          top: (target.top ?? 0) + result.dy,
        });
        target.setCoords();
      }

      drawGuides(result.guides);
    });

    canvas.on("mouse:up", clearGuides);
    canvas.on("object:modified", () => {
      clearGuides();
      onSceneChange?.(canvas.toJSON());
    });

    const emitSelection = () => {
      const ids = canvas
        .getActiveObjects()
        .map((object) => (object as fabric.Object & { id?: string }).id)
        .filter((id): id is string => typeof id === "string");
      onSelectionChange?.(ids);
    };

    canvas.on("selection:created", emitSelection);
    canvas.on("selection:updated", emitSelection);
    canvas.on("selection:cleared", () => onSelectionChange?.([]));

    // Pan : bouton du milieu, ou espace + clic gauche.
    canvas.on("mouse:down", (event) => {
      const native = event.e as MouseEvent;
      const isPanTrigger = native.button === 1 || (native.button === 0 && spaceDownRef.current);
      if (!isPanTrigger) return;
      panningRef.current = true;
      lastPanRef.current = { x: native.clientX, y: native.clientY };
      canvas.defaultCursor = "grabbing";
    });

    canvas.on("mouse:move", (event) => {
      if (!panningRef.current || !lastPanRef.current) return;
      const native = event.e as MouseEvent;
      const dx = native.clientX - lastPanRef.current.x;
      const dy = native.clientY - lastPanRef.current.y;
      lastPanRef.current = { x: native.clientX, y: native.clientY };
      canvas.relativePan(new fabric.Point(dx, dy));
    });

    canvas.on("mouse:up", () => {
      panningRef.current = false;
      lastPanRef.current = null;
      canvas.defaultCursor = "default";
    });

    // Ctrl/⌘ + molette = zoom autour du curseur (comportement Figma).
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const delta = event.deltaY > 0 ? 0.94 : 1.06;
      const pointer = new fabric.Point(event.offsetX, event.offsetY);
      const next = Math.min(Math.max(zoomRef.current * delta, MIN_ZOOM), MAX_ZOOM);
      // On redimensionne d'abord, puis on ancre le zoom sous le curseur :
      // l'ordre inverse ferait sauter le point visé à chaque cran de molette.
      applyZoom(next);
      canvas.zoomToPoint(pointer, next);
    };
    // `upperCanvasEl` existe à l'exécution mais manque aux typings 5.3 :
    // cast étroit, isolé ici, plutôt qu'un `any` global sur tout le composant.
    const container = (canvas as unknown as { upperCanvasEl: HTMLCanvasElement }).upperCanvasEl;
    container.addEventListener("wheel", onWheel, { passive: false });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space" && !isTypingTarget(event.target)) {
        spaceDownRef.current = true;
        event.preventDefault();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") spaceDownRef.current = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const observer = new ResizeObserver(() => {
      if (hostRef.current) fitToViewport();
    });
    if (hostRef.current) observer.observe(hostRef.current);

    onReady?.(canvas);

    return () => {
      observer.disconnect();
      container.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      guidesRef.current = [];
      canvas.dispose();
      canvasRef.current = null;
    };
    // Le canvas est créé une seule fois : tout changement de page passe par
    // l'effet de chargement ci-dessous, pas par une recréation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Chargement de la page -------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    setLoading(true);
    canvas.discardActiveObject();
    clearGuides();

    const scene = page.scene as Record<string, unknown> | null;
    const payload =
      scene && typeof scene === "object" && "objects" in scene
        ? scene
        : { version: "5.3.0", objects: [] };

    canvas.loadFromJSON(payload, () => {
      if (cancelled) return;
      canvas.selection = !readOnly;
      for (const object of canvas.getObjects()) {
        object.selectable = !readOnly;
        object.evented = !readOnly;
      }
      canvas.requestRenderAll();
      fitToViewport();
      afterLoadRef.current?.(canvas);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [page.id, page.scene, readOnly, clearGuides, fitToViewport]);

  // --- API impérative minimale ----------------------------------------------
  const zoomBy = useCallback(
    (delta: number) => {
      const next = Math.min(Math.max(zoomRef.current * delta, MIN_ZOOM), MAX_ZOOM);
      applyZoom(next);
    },
    [applyZoom],
  );

  return (
    <div className={className}>
      <div
        ref={hostRef}
        className="relative flex h-full w-full items-center justify-center overflow-auto bg-ink-950/95 p-6"
      >
        <div className="relative shadow-canvas ring-1 ring-white/5">
          <canvas ref={canvasElRef} aria-label="Plan de travail" role="application" />
          {loading ? (
            <div className="pointer-events-none absolute inset-0 animate-pulse bg-paper-100/10" />
          ) : null}
        </div>

        <div className="pointer-events-auto absolute bottom-4 right-4 flex items-center gap-1 rounded-md border border-white/10 bg-ink-900/90 px-1.5 py-1 text-paper-100 shadow-popover backdrop-blur">
          <button
            type="button"
            onClick={() => zoomBy(0.9)}
            className="grid h-7 w-7 place-items-center rounded text-body hover:bg-white/10"
            aria-label="Réduire le zoom"
          >
            −
          </button>
          <span className="min-w-11 text-center font-mono text-micro text-paper-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomBy(1.1)}
            className="grid h-7 w-7 place-items-center rounded text-body hover:bg-white/10"
            aria-label="Augmenter le zoom"
          >
            +
          </button>
          <button
            type="button"
            onClick={fitToViewport}
            className="ml-1 rounded px-2 py-1 text-micro uppercase tracking-[0.08em] text-paper-300 hover:bg-white/10"
          >
            Ajuster
          </button>
        </div>

        <span className="pointer-events-none absolute left-4 top-4 rounded bg-ink-900/80 px-2 py-1 font-mono text-micro text-paper-300">
          {Math.round(page.widthPx)} × {Math.round(page.heightPx)} px · {dpi} dpi
        </span>
      </div>
    </div>
  );
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || target.isContentEditable;
}
