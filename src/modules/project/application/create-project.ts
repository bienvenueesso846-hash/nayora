import type { Prisma, ProjectType } from "@prisma/client";
import { asTenant, type OrgContext } from "@/lib/auth/session";
import { slugify } from "@/lib/utils";
import { FORMAT_PRESETS, toRenderSpec } from "@/config/formats";
import { blueprintFor, paletteFromBrand } from "@/config/layouts";
import { toBrandTokens } from "@/modules/brand/domain/brand-tokens";

export interface CreateProjectInput {
  readonly title: string;
  readonly type?: ProjectType;
  readonly preset?: keyof typeof FORMAT_PRESETS;
  readonly language?: string;
}

/**
 * Crée un projet **et sa première page** dans la même transaction.
 *
 * Un projet sans page est un état impossible : l'éditeur planterait au premier
 * rendu, et la liste afficherait « 0 page » pour un document censé exister.
 */
export async function createProject(ctx: OrgContext, input: CreateProjectInput) {
  const title = input.title.trim().slice(0, 120) || "Sans titre";
  const type: ProjectType = input.type ?? "FLYER";
  const preset = FORMAT_PRESETS[input.preset ?? "A4"] ?? FORMAT_PRESETS.A4;
  const spec = toRenderSpec(preset);

  return asTenant(ctx, async (db) => {
    // `uniqueSlug` interroge la MÊME transaction, jamais le client global.
    //
    // Constaté en production : la base est servie par un pool `connection_limit=1`
    // (PgBouncer en mode transaction). Un appel au client global pendant qu'une
    // transaction tient l'unique connexion attend dix secondes puis échoue en
    // P2024 — la création de projet était donc impossible, sur un pool qui ne
    // laisse aucune marge.
    const slug = await uniqueSlug(db, ctx.organization.id, title);

    // Le brand kit nourrit la composition : accent et encre viennent de la
    // charte, la grille et le papier restent ceux du document.
    const brandKit = await db.brandKit.findFirst({
      where: { organizationId: ctx.organization.id, isDefault: true },
      select: { colors: true, fonts: true },
    });
    const brand = toBrandTokens(brandKit?.colors, brandKit?.fonts);
    const palette = paletteFromBrand(brand);

    const blueprint = blueprintFor(
      type,
      {
        title,
        geometry: { widthPx: spec.widthPx, heightPx: spec.heightPx },
        brandName: ctx.organization.name,
        pagination: true,
      },
      palette,
    );

    return db.project.create({
      data: {
        organizationId: ctx.organization.id,
        createdById: ctx.user.id,
        title,
        slug,
        type,
        status: "DRAFT",
        language: input.language ?? "fr",
        settings: {
          preset: preset.id,
          dpi: spec.dpi,
          bleedMm: spec.bleedMm,
          safeMm: spec.safeMm,
          colorMode: "RGB",
        },
        pages: {
          create: blueprint.map((page, index) => ({
            position: index,
            name: page.name,
            role: page.role,
            widthPx: spec.widthPx,
            heightPx: spec.heightPx,
            dpi: spec.dpi,
            bleedMm: spec.bleedMm,
            safeMm: spec.safeMm,
            canvasJson: { version: "5.3.0", objects: page.objects } as Prisma.InputJsonValue,
            backgroundColor: page.backgroundColor,
          })),
        },
      },
      select: { id: true, slug: true, title: true },
    });
  });
}

async function uniqueSlug(
  db: Prisma.TransactionClient,
  organizationId: string,
  title: string,
): Promise<string> {
  const base = slugify(title);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const taken = await db.project.findFirst({
      where: { organizationId, slug: candidate },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}
