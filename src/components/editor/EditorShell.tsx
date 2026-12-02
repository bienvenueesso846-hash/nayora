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
import { useCallback, useEffect, useRef, useState } from "react";
import { CanvasStage } from "@/components/editor/CanvasStage";
import { useAutosave } from "@/hooks/use-autosave";
import { exportProjectPdf } from "@/lib/pdf/client-export";
import { cn } from "@/lib/utils";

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
  elements: [];
}

export interface EditorShellProps {
  orgSlug: string;
  project: { id: string; title: string; revision: number };
  initialPages: EditorPage[];
  initialPublicId: string | null;
}

const HISTORY_LIMIT = 30;

export function EditorShell({ orgSlug, project, initialPages, initialPublicId }: EditorShellProps) {
  const [pages, setPages] = useState<EditorPage[]>(initialPages);
  const [activeId, setActiveId] = useState(initialPages[0]?.id ?? "");
  const [publicId, setPublicId] = useState<string | null>(initialPublicId);
  const [publishing, setPublishing] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canvasRef = useRef<fabric.Canvas | null>(null);
  const revisionRef = useRef(project.revision);
  /** Scènes modifiées, hors state React : un canvas ne se re-render pas. */
  const scenesRef = useRef<Record<string, unknown>>(
    Object.fromEntries(initialPages.map((page) => [page.id, page.scene])),
  );
  const historyRef = useRef<{ stack: unknown[]; index: number }>({ stack: [], index: -1 });

  const activePage = pages.find((page) => page.id === activeId) ?? pages[0];

  const buildPayload = useCallback(
    (list: EditorPage[]): SavePayload => ({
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
      elements: [],
    }),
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

  /** Enregistre la scène courante, alimente l'historique, planifie la sauvegarde. */
  const commit = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeId) return;

    const scene = { ...(canvas.toJSON() as Record<string, unknown>), version: "5.3.0" };
    scenesRef.current[activeId] = scene;

    const history = historyRef.current;
    history.stack = history.stack.slice(0, history.index + 1);
    history.stack.push(scene);
    if (history.stack.length > HISTORY_LIMIT) history.stack.shift();
    history.index = history.stack.length - 1;

    schedule(pages);
  }, [activeId, pages, schedule]);

  // --- Outils ---------------------------------------------------------------

  const addText = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activePage) return;
    const text = new fabric.Textbox("Votre texte", {
      left: 220,
      top: 320,
      width: Math.min(1600, activePage.widthPx - 440),
      fontSize: 72,
      fontFamily: "Georgia",
      fill: "#0C0E13",
      lineHeight: 1.25,
    });
    canvas.add(text);
    canvas.setActiveObject(text);
    canvas.requestRenderAll();
    commit();
  }, [activePage, commit]);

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
      canvas.loadFromJSON(scene, () => canvas.requestRenderAll());
      schedule(pages);
    },
    [activeId, pages, schedule],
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
          active.forEach((object) => canvas.remove(object));
          canvas.discardActiveObject();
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
