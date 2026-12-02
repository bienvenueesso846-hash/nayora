import type { ProjectType } from "@prisma/client";
import { asTenant, type OrgContext } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { slugify } from "@/lib/utils";
import { FORMAT_PRESETS, toRenderSpec } from "@/config/formats";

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

  return asTenant(ctx, async () => {
    const slug = await uniqueSlug(ctx.organization.id, title);

    return prisma.project.create({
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
          create: [
            {
              position: 0,
              name: "Couverture",
              role: "COVER",
              widthPx: spec.widthPx,
              heightPx: spec.heightPx,
              dpi: spec.dpi,
              bleedMm: spec.bleedMm,
              safeMm: spec.safeMm,
              canvasJson: { version: "5.3.0", objects: [] },
              backgroundColor: "#FFFFFF",
            },
          ],
        },
      },
      select: { id: true, slug: true, title: true },
    });
  });
}

async function uniqueSlug(organizationId: string, title: string): Promise<string> {
  const base = slugify(title);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const taken = await prisma.project.findFirst({
      where: { organizationId, slug: candidate },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}
