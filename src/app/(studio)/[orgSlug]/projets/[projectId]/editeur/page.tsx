import { notFound } from "next/navigation";
import { asTenant, requireOrg } from "@/lib/auth/session";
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

  const project = await asTenant(ctx, () =>
    prisma.project.findFirst({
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
  );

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
      initialPublicId={
        project.publication?.status === "LIVE" ? project.publication.publicId : null
      }
    />
  );
}
