/**
 * Autosave du document — PATCH toutes les 2,5 s d'inactivité.
 *
 * Trois garanties :
 *  - révision optimiste : un onglet resté ouvert 3 h ne peut pas écraser le
 *    travail d'un collègue (409 explicite, pas de fusion silencieuse) ;
 *  - écriture partielle : seules les pages présentes dans le payload sont
 *    touchées, une page ajoutée entre-temps n'est pas détruite ;
 *  - validation Zod complète avant toute écriture.
 */

import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { canEdit, requireProjectAccess } from "@/lib/projects/access";
import { asTenant } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { validateSavePayload } from "@/modules/project/domain/canvas-document";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  revision: z.number().int().nonnegative(),
  payload: z.unknown(),
});

export async function PATCH(
  request: Request,
  { params }: { params: { projectId: string } },
) {
  const access = await requireProjectAccess(params.projectId);
  if (!access) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!canEdit(access.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const raw = await request.json().catch(() => null);
  const envelope = bodySchema.safeParse(raw);
  if (!envelope.success) {
    return NextResponse.json({ error: "invalid_envelope" }, { status: 400 });
  }

  // Le client renvoie la révision qu'il a lue ; toute divergence signifie
  // qu'une autre session a écrit entre-temps.
  if (envelope.data.revision !== access.project.updatedAt.getTime()) {
    return NextResponse.json(
      { error: "conflict", serverRevision: access.project.updatedAt.getTime() },
      { status: 409 },
    );
  }

  const validation = validateSavePayload(envelope.data.payload);
  if (!validation.ok || !validation.data) {
    return NextResponse.json(
      { error: "invalid_payload", issues: validation.issues },
      { status: 422 },
    );
  }

  const document = validation.data;
  const ctx = {
    user: access.user,
    organization: {
      id: access.project.organizationId,
      name: "",
      slug: access.project.organizationSlug,
      plan: "",
    },
    role: access.role,
  };

  try {
    const updatedAt = await asTenant(ctx, async () => {
      const pageIds = document.pages.map((page) => page.id);

      // Une page inconnue du projet = payload corrompu ou tentative d'écriture
      // sur le projet d'un autre. On refuse l'ensemble plutôt que de deviner.
      const owned = await prisma.page.count({
        where: { projectId: params.projectId, id: { in: pageIds } },
      });
      if (owned !== pageIds.length) {
        throw new Error("page_scope_mismatch");
      }

      for (const page of document.pages) {
        await prisma.page.update({
          where: { id: page.id },
          data: {
            position: page.position,
            name: page.name ?? null,
            canvasJson: page.canvasJson as unknown as Prisma.InputJsonValue,
            role: page.role,
            widthPx: page.widthPx,
            heightPx: page.heightPx,
            dpi: page.dpi,
            bleedMm: page.bleedMm,
            safeMm: page.safeMm,
          },
        });
      }

      // Reconstruit les éléments interactifs de la page courante uniquement :
      // les autres pages gardent leurs CTA, un autosave ne les efface pas.
      const touchedPageIds = new Set(document.elements.map((element) => element.pageId));
      for (const pageId of touchedPageIds) {
        await prisma.pageElement.deleteMany({ where: { pageId } });
      }
      if (document.elements.length > 0) {
        await prisma.pageElement.createMany({
          data: document.elements.map((element) => ({
            id: element.id,
            pageId: element.pageId,
            kind: element.kind,
            label: element.label ?? null,
            config: element.config as unknown as Prisma.InputJsonValue,
            x: element.x,
            y: element.y,
            width: element.width,
            height: element.height,
            rotation: element.rotation,
            opacity: element.opacity,
            zIndex: element.zIndex,
            visible: element.visible,
            targetPageId: element.targetPageId ?? null,
            qrCodeId: element.qrCodeId ?? null,
          })),
        });
      }

      const project = await prisma.project.update({
        where: { id: params.projectId },
        data: { updatedAt: new Date() },
        select: { updatedAt: true },
      });

      await maybeSnapshot(params.projectId, access.user.id, document.pages.length);

      return project.updatedAt.getTime();
    });

    return NextResponse.json({ ok: true, revision: updatedAt });
  } catch (error) {
    if (error instanceof Error && error.message === "page_scope_mismatch") {
      return NextResponse.json({ error: "page_scope_mismatch" }, { status: 409 });
    }
    console.error("[canvas] échec de sauvegarde", error);
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}

/**
 * Snapshot d'historique au maximum toutes les 2 minutes : assez pour revenir
 * en arrière après une mauvaise manipulation, assez peu pour ne pas stocker
 * 400 versions par session d'édition.
 */
async function maybeSnapshot(projectId: string, userId: string, pageCount: number) {
  const last = await prisma.projectVersion.findFirst({
    where: { projectId, isAutosave: true },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });

  if (last && Date.now() - last.createdAt.getTime() < 120_000) return;

  const pages = await prisma.page.findMany({
    where: { projectId },
    orderBy: { position: "asc" },
    select: { id: true, position: true, canvasJson: true, role: true },
  });

  const lastSequence = await prisma.projectVersion.aggregate({
    where: { projectId },
    _max: { sequence: true },
  });

  await prisma.projectVersion.create({
    data: {
      projectId,
      createdById: userId,
      sequence: (lastSequence._max.sequence ?? 0) + 1,
      label: "Sauvegarde automatique",
      isAutosave: true,
      pageCount,
      snapshot: { pages, savedAt: new Date().toISOString() },
    },
  });
}
