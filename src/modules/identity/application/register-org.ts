import { Prisma } from "@prisma/client";
import { basePrisma } from "@/lib/db/prisma";
import { slugify } from "@/lib/utils";

/**
 * Crée une organisation pour un utilisateur déjà existant (invitation acceptée,
 * compte importé, second atelier). Réutilise exactement le même socle qu'à
 * l'inscription : membership OWNER, abonnement en essai, brand kit par défaut.
 */
export async function registerOrgForUser(userId: string, name: string): Promise<string> {
  const clean = name.trim();
  if (clean.length < 2) throw new Error("Nom d'atelier trop court.");

  return basePrisma.$transaction(async (tx) => {
    const slug = await uniqueSlug(tx, clean);

    const organization = await tx.organization.create({
      data: {
        name: clean,
        slug,
        ownerId: userId,
        plan: "STARTER",
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      },
      select: { id: true, slug: true },
    });

    await tx.membership.create({
      data: { organizationId: organization.id, userId, role: "OWNER", isBilling: true },
    });
    await tx.subscription.create({
      data: { organizationId: organization.id, plan: "STARTER", status: "TRIALING", seats: 1 },
    });
    await tx.brandKit.create({
      data: {
        organizationId: organization.id,
        name: `${clean} — identité principale`,
        isDefault: true,
      },
    });

    return organization.slug;
  });
}

async function uniqueSlug(tx: Prisma.TransactionClient, name: string): Promise<string> {
  const base = slugify(name);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const taken = await tx.organization.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}
