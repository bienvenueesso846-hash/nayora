import { NextResponse } from "next/server";
import { z } from "zod";
import { canEdit, requireProjectAccess } from "@/lib/projects/access";
import { asTenant } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  role: z.enum(["COVER", "INSIDE_COVER", "CONTENT", "SPREAD", "BACK_COVER"]).default("CONTENT"),
  name: z.string().max(120).optional(),
});

export async function POST(request: Request, { params }: { params: { projectId: string } }) {
  const access = await requireProjectAccess(params.projectId);
  if (!access) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!canEdit(access.role)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const parsed = createSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const ctx = {
    user: access.user,
    organization: { id: access.project.organizationId, name: "", slug: "", plan: "" },
    role: access.role,
  };

  const page = await asTenant(ctx, async (db) => {
    const last = await db.page.findFirst({
      where: { projectId: params.projectId },
      orderBy: { position: "desc" },
      select: { position: true, widthPx: true, heightPx: true, dpi: true, bleedMm: true, safeMm: true },
    });

    const created = await db.page.create({
      data: {
        projectId: params.projectId,
        position: (last?.position ?? -1) + 1,
        name: parsed.data.name ?? `Page ${(last?.position ?? 0) + 2}`,
        role: parsed.data.role,
        widthPx: last?.widthPx ?? 2480,
        heightPx: last?.heightPx ?? 3508,
        dpi: last?.dpi ?? 300,
        bleedMm: last?.bleedMm ?? 3,
        safeMm: last?.safeMm ?? 5,
        canvasJson: { version: "5.3.0", objects: [] },
        backgroundColor: "#FCFAF6",
      },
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
        canvasJson: true,
        backgroundColor: true,
      },
    });

    const touched = await db.project.update({
      where: { id: params.projectId },
      data: { updatedAt: new Date() },
      select: { updatedAt: true },
    });

    return { page: created, revision: touched.updatedAt.getTime() };
  });

  return NextResponse.json(page);
}

export async function DELETE(request: Request, { params }: { params: { projectId: string } }) {
  const access = await requireProjectAccess(params.projectId);
  if (!access) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!canEdit(access.role)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const pageId = new URL(request.url).searchParams.get("pageId");
  if (!pageId) return NextResponse.json({ error: "pageId_required" }, { status: 400 });

  const ctx = {
    user: access.user,
    organization: { id: access.project.organizationId, name: "", slug: "", plan: "" },
    role: access.role,
  };

  const result = await asTenant(ctx, async (db) => {
    const total = await db.page.count({ where: { projectId: params.projectId } });
    if (total <= 1) return { ok: false, reason: "last_page" as const };

    const target = await db.page.findFirst({
      where: { id: pageId, projectId: params.projectId },
      select: { position: true },
    });
    if (!target) return { ok: false, reason: "not_found" as const };

    // `db` est DÉJÀ une transaction : en ouvrir une seconde est impossible
    // (Prisma refuse.TransactionClient.$transaction). On réutilise la portée.
    const revision = await (async () => {
      await db.page.delete({ where: { id: pageId } });
      // Réindexation 0..n-1 : la contrainte différée autorise la permutation
      // tant qu'elle est cohérente au commit.
      const rest = await db.page.findMany({
        where: { projectId: params.projectId },
        orderBy: { position: "asc" },
        select: { id: true, position: true },
      });
      for (const [index, page] of rest.entries()) {
        if (page.position !== index) {
          await db.page.update({ where: { id: page.id }, data: { position: index } });
        }
      }
      await db.project.update({
        where: { id: params.projectId },
        data: { updatedAt: new Date() },
      });
    })();

    return { ok: true as const };
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.reason },
      { status: result.reason === "last_page" ? 409 : 404 },
    );
  }
  return NextResponse.json(result);
}
