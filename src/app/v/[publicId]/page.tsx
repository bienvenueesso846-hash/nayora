import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { basePrisma } from "@/lib/db/prisma";
import { Flipbook, type FlipPage } from "@/components/reader/Flipbook";
import { PasswordGate } from "@/components/reader/PasswordGate";
import { ACCESS_COOKIE, readAccessToken } from "@/lib/publication/access-token";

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
function brandOf(publication: { readerSettings: unknown }): string {
  const settings = (publication.readerSettings ?? {}) as Record<string, unknown>;
  return typeof settings.brandName === "string" && settings.brandName ? settings.brandName : "NAYORA";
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
      // public n'a plus besoin de lire `projects`, isolée par RLS.
      //
      // La relation `project` n'est volontairement PAS sélectionnée : sous RLS,
      // une relation obligatoire dont la ligne est masquée fait planter le
      // moteur Prisma (`Option::unwrap()` sur None) au lieu de rendre null.
      readerSettings: true,
      passwordHash: true,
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

  const title = publication.seoTitle ?? "Cahier";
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

export default async function ReaderPage({
  params,
  searchParams,
}: {
  params: { publicId: string };
  searchParams: { erreur?: string };
}) {
  const publication = await loadPublication(params.publicId);

  if (!publication || publication.status !== "LIVE") notFound();
  if (publication.visibility === "PRIVATE") notFound();

  // Publication protégée : rien du cahier n'est sérialisé avant validation.
  // Le jeton en cookie est vérifié côté serveur, lié à cette publication et à
  // cette empreinte de mot de passe — changer le mot de passe invalide l'accès.
  if (publication.visibility === "PASSWORD") {
    if (!publication.passwordHash) notFound();

    const token = (await cookies()).get(ACCESS_COOKIE)?.value;
    const granted = readAccessToken(token, publication.publicId, publication.passwordHash) !== null;

    if (!granted) {
      return (
        <PasswordGate
          publicId={publication.publicId}
          title={publication.seoTitle ?? "Cahier"}
          failed={searchParams.erreur === "mot-de-passe"}
        />
      );
    }
  }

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
        title={publication.seoTitle ?? "Cahier"}
        brand={brandOf(publication)}
        allowDownload={publication.allowDownload}
      />
    </main>
  );
}
