import { notFound } from "next/navigation";
import { asTenant, requireOrg } from "@/lib/auth/session";
import { toBrandTokens } from "@/modules/brand/domain/brand-tokens";
import { prisma } from "@/lib/db/prisma";
import {
  EditorShell,
  type EditorElement,
  type EditorPage,
} from "@/components/editor/EditorShell";

export const dynamic = "force-dynamic";

export default async function EditorPage({
  params,
}: {
  params: { orgSlug: string; projectId: string };
}) {
  const ctx = await requireOrg(params.orgSlug);

  // Le brand kit par défaut est lu en même temps que le projet : une seule
  // transaction, donc un seul contexte tenant, et pas de fenêtre où l'un existe
  // sans l'autre.
  const { project, brandKit } = await asTenant(ctx, async (db) => {
    const [loadedProject, loadedKit] = await Promise.all([
      db.project.findFirst({
      where: { id: params.projectId, deletedAt: null },
      select: {
        id: true,
        title: true,
        updatedAt: true,
        publication: { select: { publicId: true, status: true } },
        pages: {
          orderBy: { position: "asc" },
          select: {
            id: true,
            position: true,
            name: true,
            role: true,
            widthPx: true,
            heightPx: true,
            dpi: true,
            bleedMm: true,
            safeMm: true,
            backgroundColor: true,
            canvasJson: true,
            elements: {
              select: {
                id: true,
                kind: true,
                label: true,
                config: true,
                x: true,
                y: true,
                width: true,
                height: true,
                rotation: true,
                opacity: true,
                zIndex: true,
                visible: true,
              },
            },
          },
        },
      },
      }),
      db.brandKit.findFirst({
        where: { organizationId: ctx.organization.id, isDefault: true },
        select: { colors: true, fonts: true },
      }),
    ]);
    return { project: loadedProject, brandKit: loadedKit };
  });

  if (!project) notFound();

  const initialPages: EditorPage[] = project.pages.map((page) => ({
    id: page.id,
    position: page.position,
    name: page.name,
    role: page.role,
    widthPx: page.widthPx,
    heightPx: page.heightPx,
    dpi: page.dpi,
    bleedMm: page.bleedMm,
    safeMm: page.safeMm,
    backgroundColor: page.backgroundColor,
    scene: page.canvasJson,
  }));

  const initialElements: EditorElement[] = project.pages.flatMap((page) =>
    page.elements.map((element) => ({
      id: element.id,
      pageId: page.id,
      kind: element.kind,
      label: element.label,
      config: (element.config ?? {}) as Record<string, unknown>,
      x: element.x,
      y: element.y,
      width: element.width,
      height: element.height,
      rotation: element.rotation,
      opacity: element.opacity,
      zIndex: element.zIndex,
      visible: element.visible,
    })),
  );

  const brand = toBrandTokens(brandKit?.colors, brandKit?.fonts);

  return (
    <EditorShell
      orgSlug={ctx.organization.slug}
      project={{
        id: project.id,
        title: project.title,
        revision: project.updatedAt.getTime(),
      }}
      initialPages={initialPages}
      initialElements={initialElements}
      brand={brand}
      initialPublicId={
        project.publication?.status === "LIVE" ? project.publication.publicId : null
      }
    />
  );
}
