import { notFound } from "next/navigation";
import { asTenant, requireOrg } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { EditorShell, type EditorPage } from "@/components/editor/EditorShell";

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

  return (
    <EditorShell
      orgSlug={ctx.organization.slug}
      project={{
        id: project.id,
        title: project.title,
        revision: project.updatedAt.getTime(),
      }}
      initialPages={initialPages}
      initialPublicId={
        project.publication?.status === "LIVE" ? project.publication.publicId : null
      }
    />
  );
}
