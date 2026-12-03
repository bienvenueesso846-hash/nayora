"use client";

/**
 * Lecteur public — StPageFlip + rendu Fabric statique.
 *
 * Chaque page est rendue une fois en JPEG (échelle 0,45) puis confiée à
 * StPageFlip : le moteur de feuilletage n'a jamais à connaître Fabric, et le
 * lecteur reste fluide même sur un mobile modeste.
 *
 * Les CTA (WhatsApp, lien, vidéo) sont des overlays DOM positionnés en
 * pourcentage : ils restent cliquables sur la page tournée, contrairement à un
 * lien dessiné dans le canvas rastérisé.
 */

import { fabric } from "fabric";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PageFlip } from "page-flip";

export interface FlipElement {
  id: string;
  kind: string;
  label: string | null;
  config: Record<string, unknown>;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FlipPage {
  id: string;
  widthPx: number;
  heightPx: number;
  backgroundColor: string;
  scene: unknown;
  elements: FlipElement[];
}

interface FlipbookProps {
  publicId: string;
  pages: FlipPage[];
  title: string;
  brand: string;
  allowDownload: boolean;
}

const RENDER_SCALE = 0.45;

async function renderPageToDataUrl(page: FlipPage): Promise<string> {
  const element = document.createElement("canvas");
  const canvas = new fabric.StaticCanvas(element, {
    width: Math.round(page.widthPx * RENDER_SCALE),
    height: Math.round(page.heightPx * RENDER_SCALE),
    backgroundColor: page.backgroundColor || "#FFFFFF",
    enableRetinaScaling: false,
  });

  const scene =
    page.scene && typeof page.scene === "object"
      ? (page.scene as Record<string, unknown>)
      : { version: "5.3.0", objects: [] };

  // `loadFromJSON` commence par `clear()`, qui vide la couleur de fond posée
  // ci-dessus. Sans ce rappel, la page sort en JPEG sur fond transparent :
  // le décodeur le rend noir et le document devient illisible. Le fond doit
  // donc être réappliqué APRÈS le chargement du scene graph.
  await new Promise<void>((resolve) => {
    canvas.loadFromJSON(scene, () => {
      canvas.setBackgroundColor(page.backgroundColor || "#FFFFFF", () => resolve());
    });
  });

  canvas.setZoom(RENDER_SCALE);
  canvas.setDimensions({
    width: Math.round(page.widthPx * RENDER_SCALE),
    height: Math.round(page.heightPx * RENDER_SCALE),
  });
  canvas.renderAll();

  const url = canvas.toDataURL({ format: "jpeg", quality: 0.82 });
  canvas.dispose();
  return url;
}

export function Flipbook({ publicId, pages, title, brand, allowDownload }: FlipbookProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const flipRef = useRef<PageFlip | null>(null);

  const [images, setImages] = useState<string[]>([]);
  const [current, setCurrent] = useState(0);
  const [ready, setReady] = useState(false);

  // Rendu des pages (séquentiel : un mobile n'aime pas 8 canvas en parallèle).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const output: string[] = [];
      for (const page of pages) {
        const url = await renderPageToDataUrl(page);
        if (cancelled) return;
        output.push(url);
        setImages([...output]);
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [pages]);

  // Initialisation du moteur de feuilletage.
  useEffect(() => {
    if (!ready || !hostRef.current || images.length === 0) return;
    let disposed = false;

    (async () => {
      const { PageFlip } = await import("page-flip");
      if (disposed || !hostRef.current) return;

      // La hauteur maximale se déduit de la fenêtre : une page A4 plafonnée à
      // 1080 px dépasse un écran de 1000 px et pousse la navigation sous la
      // ligne de flottaison. On réserve l'en-tête, le pied et une respiration.
      // La contrainte qui mord est la hauteur, pas la largeur : une double page
      // A4 grandit de 1,414 pour 1 en hauteur. En ne bornant que la largeur, le
      // livre débordait de la scène et le bas de page était rogné.
      const ratio = (pages[0]?.heightPx ?? 3508) / (pages[0]?.widthPx ?? 2480);
      const verticalBudget = Math.max(420, window.innerHeight - 176);
      const maxHeight = Math.min(1080, verticalBudget);
      const maxWidth = Math.min(
        760,
        Math.max(280, Math.floor(window.innerWidth * 0.48)),
        Math.floor(verticalBudget / ratio),
      );

      const book = new PageFlip(hostRef.current, {
        width: 420,
        height: 594,
        size: "stretch",
        minWidth: 280,
        maxWidth,
        minHeight: 400,
        maxHeight,
        showCover: true,
        usePortrait: true,
        mobileScrollSupport: true,
        drawShadow: true,
        maxShadowOpacity: 0.25,
        showPageCorners: true,
        disableFlipByClick: false,
      });

      book.loadFromHTML(hostRef.current.querySelectorAll<HTMLElement>(".flip-page"));
      book.on("flip", (event) => {
        const index = typeof event.data === "number" ? event.data : Number(event.data);
        if (!Number.isNaN(index)) {
          setCurrent(index);
          void track("PAGE_VIEW", publicId, index);
        }
      });

      flipRef.current = book;
    })();

    return () => {
      disposed = true;
      try {
        flipRef.current?.destroy();
      } catch {
        /* StPageFlip lève si le DOM a déjà été démonté : sans conséquence. */
      }
      flipRef.current = null;
    };
  }, [ready, images.length, publicId]);

  // Session de lecture : une ouverture, un événement.
  useEffect(() => {
    void track("VIEW", publicId, 0);
  }, [publicId]);

  const goNext = useCallback(() => flipRef.current?.flipNext(), []);
  const goPrev = useCallback(() => flipRef.current?.flipPrev(), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") goNext();
      if (event.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-white/10 px-5 py-3">
        <div className="min-w-0">
          <p className="truncate font-display text-body font-semibold text-paper-50">{title}</p>
          <p className="truncate font-mono text-[0.55rem] uppercase tracking-[0.14em] text-paper-200/40">
            {brand}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {allowDownload ? (
            <span className="hidden font-mono text-[0.55rem] uppercase tracking-[0.12em] text-paper-200/40 sm:block">
              téléchargement autorisé
            </span>
          ) : null}
          <a
            href={`/api/qr/${publicId}`}
            target="_blank"
            rel="noreferrer"
            className="rounded border border-white/15 px-2.5 py-1 text-caption text-paper-200/70 hover:bg-white/10"
          >
            QR
          </a>
        </div>
      </header>

      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden px-3 py-4"
        style={{ maxHeight: "calc(100vh - 132px)" }}
      >
        {!ready ? (
          <div className="flex flex-col items-center gap-3">
            <div className="h-1 w-40 overflow-hidden rounded bg-white/10">
              <div
                className="h-full bg-brass-500 transition-all"
                style={{ width: `${(images.length / Math.max(pages.length, 1)) * 100}%` }}
              />
            </div>
            <p className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-paper-200/40">
              Composition du cahier — {images.length}/{pages.length}
            </p>
          </div>
        ) : null}

        {/* StPageFlip dimensionne le livre sur son parent : c'est donc la scène
            qui doit être bornée, sinon la page A4 pousse la navigation sous la
            ligne de flottaison. */}
        <div
          ref={hostRef}
          className={ready ? "block h-full max-w-full" : "pointer-events-none absolute opacity-0"}
        >
          {pages.map((page, index) => (
            <div
              key={page.id}
              className="flip-page relative overflow-hidden bg-white"
              data-density={index === 0 || index === pages.length - 1 ? "hard" : "soft"}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={images[index]}
                alt={`Page ${index + 1}`}
                className="block h-full w-full object-contain"
                draggable={false}
              />
              {page.elements.map((element) => (
                <InteractiveOverlay key={element.id} element={element} publicId={publicId} />
              ))}
            </div>
          ))}
        </div>
      </div>

      <footer className="flex items-center justify-between border-t border-white/10 px-5 py-3">
        <button
          type="button"
          onClick={goPrev}
          className="rounded border border-white/15 px-3 py-1.5 text-caption text-paper-200/70 hover:bg-white/10"
        >
          ← Précédent
        </button>
        <p className="font-mono text-[0.6rem] uppercase tracking-[0.16em] text-paper-200/40">
          {Math.min(current + 1, pages.length)} / {pages.length}
        </p>
        <button
          type="button"
          onClick={goNext}
          className="rounded border border-white/15 px-3 py-1.5 text-caption text-paper-200/70 hover:bg-white/10"
        >
          Suivant →
        </button>
      </footer>
    </div>
  );
}

function InteractiveOverlay({
  element,
  publicId,
}: {
  element: FlipElement;
  publicId: string;
}) {
  const style: React.CSSProperties = {
    left: `${element.x * 100}%`,
    top: `${element.y * 100}%`,
    width: `${element.width * 100}%`,
    height: `${element.height * 100}%`,
  };

  if (element.kind === "BUTTON_WHATSAPP") {
    const phone = String(element.config.phone ?? "").replace(/[^\d]/g, "");
    const message = encodeURIComponent(String(element.config.message ?? ""));
    return (
      <a
        href={`https://wa.me/${phone}${message ? `?text=${message}` : ""}`}
        target="_blank"
        rel="noreferrer"
        style={style}
        className="absolute grid place-items-center rounded bg-[#25D366] text-[0.6rem] font-semibold text-white/95 shadow-lg"
      >
        {element.label ?? "WhatsApp"}
      </a>
    );
  }

  // Le QR n'est pas une zone cliquable invisible : il affiche le code réel du
  // cahier, généré par l'API. Un lecteur peut donc le scanner à l'écran, ce
  // qu'un rectangle cliquable ne permettait pas.
  if (element.kind === "QR") {
    return (
      <img
        src={`/api/qr/${publicId}`}
        alt={element.label ?? "QR code du cahier"}
        style={style}
        className="absolute rounded-sm bg-white p-1 shadow-sm"
        draggable={false}
      />
    );
  }

  if (element.kind === "LINK") {
    const url = String(element.config.url ?? "");
    if (!url) return null;
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        style={style}
        className="absolute rounded ring-2 ring-brass-500/0 transition hover:ring-brass-500/70"
        aria-label={element.label ?? "Lien"}
      />
    );
  }

  if (element.kind === "VIDEO") {
    const url = String(element.config.url ?? "");
    if (!url) return null;
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        style={style}
        className="absolute grid place-items-center rounded bg-ink-950/70 text-paper-50"
      >
        ▶
      </a>
    );
  }

  return null;
}

async function track(
  type: "VIEW" | "PAGE_VIEW" | "CTA_CLICK" | "DOWNLOAD",
  publicId: string,
  pageIndex: number,
): Promise<void> {
  try {
    await fetch("/api/analytics", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ publicId, type, pageIndex }),
      keepalive: true,
    });
  } catch {
    /* La mesure ne doit jamais casser la lecture. */
  }
}
