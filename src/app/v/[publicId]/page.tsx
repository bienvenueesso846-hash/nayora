import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { basePrisma } from "@/lib/db/prisma";
import { Flipbook, type FlipPage } from "@/components/reader/Flipbook";

export const dynamic = "force-dynamic";

interface SnapshotPage {
  id: string;
  position: number;
  name?: string | null;
  widthPx: number;
  heightPx: number;
  dpi?: number;
  backgroundColor?: string;
  canvasJson: unknown;
}

interface SnapshotElement {
  id: string;
  pageId: string;
  kind: string;
  label?: string | null;
  config: unknown;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

/**
 * Marque affichée sous le titre. Elle est figée dans `readerSettings` à la
 * diffusion : c'est ce qui permet au lecteur public de ne jamais interroger
 * `projects`, dont l'accès est restreint au tenant.
 */
function brandOf(publication: { readerSettings: unknown; project: { title: string } | null }): string {
  const settings = (publication.readerSettings ?? {}) as Record<string, unknown>;
  const stored = typeof settings.brandName === "string" ? settings.brandName : "";
  return stored || publication.project?.title || "NAYORA";
}

async function loadPublication(publicId: string) {
  return basePrisma.publication.findUnique({
    where: { publicId },
    select: {
      id: true,
      publicId: true,
      status: true,
      visibility: true,
      allowDownload: true,
      seoTitle: true,
      seoDescription: true,
      // La marque est recopiée dans la publication à la diffusion : le lecteur
      // public n'a ainsi plus besoin de lire `projects`, table isolée par RLS.
      readerSettings: true,
      project: { select: { title: true } },
      version: { select: { snapshot: true } },
    },
  });
}

export async function generateMetadata({
  params,
}: {
  params: { publicId: string };
}): Promise<Metadata> {
  const publication = await loadPublication(params.publicId);
  if (!publication) return { title: "Document introuvable" };

  const title = publication.seoTitle ?? publication.project?.title ?? "Cahier";
  return {
    title,
    description:
      publication.seoDescription ??
      `${title} — cahier feuilletable publié avec NAYORA.`,
    openGraph: {
      title,
      description: publication.seoDescription ?? undefined,
      type: "article",
    },
    robots: publication.visibility === "PUBLIC_EMBED" ? { index: true } : { index: false },
  };
}

export default async function ReaderPage({ params }: { params: { publicId: string } }) {
  const publication = await loadPublication(params.publicId);

  if (!publication || publication.status !== "LIVE") notFound();
  if (publication.visibility === "PRIVATE") notFound();

  const snapshot = publication.version.snapshot as {
    pages?: SnapshotPage[];
    elements?: SnapshotElement[];
  } | null;

  const pages: FlipPage[] = (snapshot?.pages ?? [])
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((page) => ({
      id: page.id,
      widthPx: page.widthPx,
      heightPx: page.heightPx,
      backgroundColor: page.backgroundColor ?? "#FFFFFF",
      scene: page.canvasJson,
      elements: (snapshot?.elements ?? [])
        .filter((element) => element.pageId === page.id)
        .sort((a, b) => a.zIndex - b.zIndex)
        .map((element) => ({
          id: element.id,
          kind: element.kind,
          label: element.label ?? null,
          config: element.config as Record<string, unknown>,
          x: element.x,
          y: element.y,
          width: element.width,
          height: element.height,
        })),
    }));

  if (pages.length === 0) notFound();

  return (
    <main className="reader-shell min-h-screen bg-ink-950">
      <Flipbook
        publicId={publication.publicId}
        pages={pages}
        title={publication.seoTitle ?? publication.project?.title ?? "Cahier"}
        brand={brandOf(publication)}
        allowDownload={publication.allowDownload}
      />
    </main>
  );
}
