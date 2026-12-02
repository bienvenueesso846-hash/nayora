/**
 * Publication : crée une version figée, puis pointe la publication dessus.
 *
 * L'ordre compte. Si l'on publiait le projet directement, le lien déjà envoyé
 * à un client changerait à la prochaine sauvegarde. Ici, le lien public lit
 * `ProjectVersion.snapshot` : il est reproductible, archivable et opposable.
 */

import { NextResponse } from "next/server";
import { canEdit, requireProjectAccess } from "@/lib/projects/access";
import { asTenant } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { shortId } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: { projectId: string } }) {
  const access = await requireProjectAccess(params.projectId);
  if (!access) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!canEdit(access.role)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as {
    visibility?: "PRIVATE" | "PASSWORD" | "PUBLIC_EMBED";
    allowDownload?: boolean;
  };

  const ctx = {
    user: access.user,
    organization: { id: access.project.organizationId, name: "", slug: "", plan: "" },
    role: access.role,
  };

  try {
    const result = await asTenant(ctx, async () => {
      const pages = await prisma.page.findMany({
        where: { projectId: params.projectId },
        orderBy: { position: "asc" },
        select: {
          id: true,
          position: true,
          name: true,
          role: true,
          widthPx: true,
          heightPx: true,
          dpi: true,
          backgroundColor: true,
          canvasJson: true,
        },
      });

      if (pages.length === 0) throw new Error("empty_project");

      const [elements, project] = await Promise.all([
        prisma.pageElement.findMany({
          where: { page: { projectId: params.projectId }, visible: true },
          select: {
            id: true,
            pageId: true,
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
            targetPageId: true,
            qrCodeId: true,
          },
        }),
        prisma.project.findUniqueOrThrow({
          where: { id: params.projectId },
          select: { title: true, slug: true, updatedAt: true, organization: { select: { name: true } } },
        }),
      ]);

      const lastSequence = await prisma.projectVersion.aggregate({
        where: { projectId: params.projectId },
        _max: { sequence: true },
      });

      const version = await prisma.projectVersion.create({
        data: {
          projectId: params.projectId,
          createdById: access.user.id,
          sequence: (lastSequence._max.sequence ?? 0) + 1,
          label: `Publication du ${new Date().toLocaleDateString("fr-FR")}`,
          isAutosave: false,
          pageCount: pages.length,
          changeSummary: `${pages.length} pages publiées`,
          snapshot: { pages, elements, settings: {}, publishedAt: new Date().toISOString() },
        },
        select: { id: true },
      });

      const existing = await prisma.publication.findUnique({
        where: { projectId: params.projectId },
        select: { id: true, publicId: true },
      });

      const publication = existing
        ? await prisma.publication.update({
            where: { projectId: params.projectId },
            data: {
              versionId: version.id,
              status: "LIVE",
              visibility: body.visibility ?? "PUBLIC_EMBED",
              allowDownload: body.allowDownload ?? false,
              firstPublishedAt: undefined,
            },
            select: { publicId: true },
          })
        : await prisma.publication.create({
            data: {
              projectId: params.projectId,
              versionId: version.id,
              publicId: shortId(12),
              status: "LIVE",
              visibility: body.visibility ?? "PUBLIC_EMBED",
              allowDownload: body.allowDownload ?? false,
              firstPublishedAt: new Date(),
              seoTitle: project.title,
              readerSettings: { brandName: project.organization.name },
            },
            select: { publicId: true },
          });

      const touched = await prisma.project.update({
        where: { id: params.projectId },
        data: { status: "PUBLISHED", publishedAt: new Date() },
        select: { updatedAt: true },
      });

      return {
        publicId: publication.publicId,
        version: version.id,
        pageCount: pages.length,
        revision: touched.updatedAt.getTime(),
      };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof Error && error.message === "empty_project") {
      return NextResponse.json({ error: "empty_project" }, { status: 409 });
    }
    console.error("[publish] échec", error);
    return NextResponse.json({ error: "publish_failed" }, { status: 500 });
  }
}
