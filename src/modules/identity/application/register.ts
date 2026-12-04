/**
 * Création d'un compte + de son organisation.
 *
 * Une inscription n'est jamais « un utilisateur » : c'est un utilisateur, une
 * organisation, un membership OWNER, un abonnement en essai et un brand kit
 * par défaut. Créer ces objets séparément laisse des comptes à moitié
 * fonctionnels (connecté, mais sans atelier) — la pire première impression.
 */

import { hash } from "bcryptjs";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { basePrisma } from "@/lib/db/prisma";
import { slugify } from "@/lib/utils";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Votre nom est trop court.").max(80),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z
    .string()
    .min(10, "10 caractères minimum.")
    .max(200)
    .regex(/[a-zA-Z]/, "Ajoutez au moins une lettre.")
    .regex(/[0-9]/, "Ajoutez au moins un chiffre."),
  organizationName: z.string().trim().min(2, "Nom de l'atelier trop court.").max(80),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export type RegisterResult =
  | { ok: true; userId: string; organizationSlug: string }
  | { ok: false; error: "email_taken" | "invalid" | "unknown"; message: string };

export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "invalid",
      message: parsed.error.issues[0]?.message ?? "Données invalides.",
    };
  }

  const { name, email, password, organizationName } = parsed.data;
  const passwordHash = await hash(password, 12);

  try {
    const result = await basePrisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, email, passwordHash, locale: "fr" },
        select: { id: true },
      });

      const slug = await uniqueOrgSlug(tx, organizationName);

      const organization = await tx.organization.create({
        data: {
          name: organizationName,
          slug,
          ownerId: user.id,
          plan: "STARTER",
          trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
        select: { id: true, slug: true },
      });

      // `subscriptions` et `brand_kits` sont sous RLS **et** FORCE : la politique
      // `organizationId = app_current_org()` s'applique au propriétaire aussi.
      // L'organisation vient d'exister ; on pose donc son contexte dans CETTE
      // transaction avant les lignes qui en dépendent. Sans cela, la 4e écriture
      // viole la politique (42501) et toute l'inscription est annulée.
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${user.id}, true)`;
      await tx.$executeRaw`SELECT set_config('app.current_org_id', ${organization.id}, true)`;

      await tx.membership.create({
        data: {
          organizationId: organization.id,
          userId: user.id,
          role: "OWNER",
          isBilling: true,
        },
      });

      await tx.subscription.create({
        data: {
          organizationId: organization.id,
          plan: "STARTER",
          status: "TRIALING",
          seats: 1,
        },
      });

      await tx.brandKit.create({
        data: {
          organizationId: organization.id,
          name: `${organizationName} — identité principale`,
          isDefault: true,
          colors: [],
          fonts: [],
        },
      });

      return { userId: user.id, organizationSlug: organization.slug };
    });

    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return {
        ok: false,
        error: "email_taken",
        message: "Un compte existe déjà avec cette adresse.",
      };
    }
    console.error("[register] échec", error);
    return {
      ok: false,
      error: "unknown",
      message: "Impossible de créer le compte pour le moment.",
    };
  }
}

async function uniqueOrgSlug(
  tx: Prisma.TransactionClient,
  name: string,
): Promise<string> {
  const base = slugify(name);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const existing = await tx.organization.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}
