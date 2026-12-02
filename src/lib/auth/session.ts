/**
 * Accès au contexte d'exécution : qui, dans quelle organisation, avec quel rôle.
 *
 * Toutes les pages du studio passent par `requireOrg`. Une page qui interroge
 * la base sans passer par ici est un bug de sécurité, pas une optimisation.
 */

import { notFound, redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { auth } from "@/auth";
import { basePrisma } from "@/lib/db/prisma";
import { runWithTenant, type MembershipRole, type TenantContext } from "@/lib/db/tenant-context";

export interface SessionUser {
  readonly id: string;
  readonly email: string;
  readonly name: string | null;
}

export interface OrgContext {
  readonly user: SessionUser;
  readonly organization: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly plan: string;
  };
  readonly role: MembershipRole;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) return null;
  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name ?? null,
  };
}

export async function requireUser(redirectTo = "/connexion"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(redirectTo);
  return user;
}

/**
 * Résout l'organisation depuis le slug de l'URL **et** vérifie l'appartenance.
 * `notFound()` plutôt que `forbidden()` : on ne révèle pas l'existence d'un
 * tenant à un utilisateur qui n'y a pas accès.
 */
export async function requireOrg(slug: string): Promise<OrgContext> {
  const user = await requireUser();

  const membership = await basePrisma.membership.findFirst({
    where: {
      userId: user.id,
      organization: { slug, deletedAt: null },
    },
    select: {
      role: true,
      organization: { select: { id: true, name: true, slug: true, plan: true } },
    },
  });

  if (!membership) notFound();

  return { user, organization: membership.organization, role: membership.role as MembershipRole };
}

export function tenantContext(ctx: OrgContext): TenantContext {
  return {
    organizationId: ctx.organization.id,
    userId: ctx.user.id,
    role: ctx.role,
    requestId: randomUUID(),
  };
}

/**
 * Exécute une lecture/écriture dans le contexte tenant (ALS + extension Prisma).
 * À utiliser pour TOUTE requête portant sur un modèle multi-tenant.
 */
export async function asTenant<T>(ctx: OrgContext, fn: () => Promise<T>): Promise<T> {
  // `await fn()` DOIT se produire à l'intérieur de la portée ALS.
  // Un PrismaPromise est paresseux : il ne s'exécute qu'au `.then()`. Si on
  // retournait la promesse telle quelle, l'abonnement serait fait après la
  // sortie de `runWithTenant` et l'extension ne verrait aucun contexte —
  // exactement le bug qui faisait échouer l'éditeur en 500.
  return runWithTenant(tenantContext(ctx), async () => await fn());
}

export async function listOrganizationsForUser(userId: string) {
  return basePrisma.membership.findMany({
    where: { userId, organization: { deletedAt: null } },
    select: {
      role: true,
      organization: { select: { id: true, name: true, slug: true, plan: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}
