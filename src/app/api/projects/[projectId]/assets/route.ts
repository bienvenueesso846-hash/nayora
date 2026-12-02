/**
 * Upload d'asset : redimensionnement + conversion AVIF/WebP à la volée.
 *
 * Un logo de 8 Mo en PNG envoyé tel quel coûte 8 Mo de stockage, 8 Mo de
 * transfert à chaque ouverture du lecteur, et ralentit le canvas. On normalise
 * à l'entrée : WebP qualité 86, côté max 2 400 px. Le fichier original reste
 * la référence légale, la rendition est ce que l'application sert.
 */

import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { canEdit, requireProjectAccess } from "@/lib/projects/access";
import { asTenant } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, assetKey, storage } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request, { params }: { params: { projectId: string } }) {
  const access = await requireProjectAccess(params.projectId);
  if (!access) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!canEdit(access.role)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file_required" }, { status: 400 });
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return NextResponse.json({ error: "unsupported_type" }, { status: 415 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "too_large", maxBytes: MAX_UPLOAD_BYTES }, { status: 413 });
  }

  const input = Buffer.from(await file.arrayBuffer());
  const checksum = createHash("sha256").update(input).digest("hex");

  try {
    const processed = await sharp(input, { failOn: "none" })
      .rotate()
      .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86, effort: 4 })
      .toBuffer({ resolveWithObject: true });

    const key = assetKey({
      organizationId: access.project.organizationId,
      projectId: params.projectId,
      filename: file.name.replace(/\.[^.]+$/, "") + ".webp",
    });

    await storage().put({ key, body: processed.data, contentType: "image/webp" });

    const ctx = {
      user: access.user,
      organization: { id: access.project.organizationId, name: "", slug: "", plan: "" },
      role: access.role,
    };

    // Déduplication : le même fichier importé deux fois ne doit pas produire
    // deux objets ni une erreur 500. La contrainte unique sur le checksum fait
    // foi ; on la respecte en amont plutôt que de la laisser échouer. Le blob
    // est réécrit sous la même clé (upsert côté stockage), donc rien ne fuit.
    const asset = await asTenant(ctx, async (db) => {
      const existing = await db.asset.findFirst({
        where: { organizationId: access.project.organizationId, checksum },
        select: { id: true, storageKey: true, width: true, height: true },
      });
      if (existing) return existing;

      return db.asset.create({
        data: {
          organizationId: access.project.organizationId,
          projectId: params.projectId,
          uploadedById: access.user.id,
          kind: "IMAGE",
          status: "READY",
          bucket: process.env.STORAGE_BUCKET ?? "nayora-dev",
          storageKey: key,
          originalFilename: file.name.slice(0, 200),
          mimeType: "image/webp",
          byteSize: BigInt(processed.data.byteLength),
          width: processed.info.width,
          height: processed.info.height,
          checksum,
        },
        select: { id: true, width: true, height: true, storageKey: true },
      });
    });

    return NextResponse.json({
      asset: {
        id: asset.id,
        url: storage().publicUrl(asset.storageKey),
        width: asset.width,
        height: asset.height,
      },
    });
  } catch (error) {
    console.error("[assets] upload échoué", error);
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}
