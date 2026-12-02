import { withUser } from "@/lib/db/prisma";
import { getSessionUser, type OrgContext, type SessionUser } from "@/lib/auth/session";
import type { MembershipRole } from "@/lib/db/tenant-context";

export interface ProjectAccess {
  readonly user: SessionUser;
  readonly project: {
    readonly id: string;
    readonly title: string;
    readonly organizationId: string;
    readonly organizationSlug: string;
    readonly updatedAt: Date;
    readonly pageCount: number;
  };
  readonly role: MembershipRole;
}

/**
 * Point d'entrée unique des routes API touchant un projet.
 *
 * On résout l'appartenance **par la jointure** (project → organization →
 * membership), jamais par un `organizationId` fourni par le client : c'est
 * exactement le paramètre qu'un attaquant contrôle.
 */
export async function requireProjectAccess(projectId: string): Promise<ProjectAccess | null> {
  const user = await getSessionUser();
  if (!user) return null;

  // Sous RLS, `projects` n'est lisible que par le tenant courant. Ici le tenant
  // n'est pas encore connu : la lecture passe donc par la portée utilisateur,
  // dont la politique borne le résultat aux organisations dont il est membre.
  const project = await withUser(user.id, (tx) => tx.project.findFirst({
    where: {
      id: projectId,
      deletedAt: null,
      organization: {
        deletedAt: null,
        memberships: { some: { userId: user.id } },
      },
    },
    select: {
      id: true,
      title: true,
      organizationId: true,
      updatedAt: true,
      pageCount: true,
      organization: {
        select: {
          slug: true,
          memberships: {
            where: { userId: user.id },
            select: { role: true },
            take: 1,
          },
        },
      },
    },
  }));

  if (!project) return null;

  const membership = project.organization.memberships[0];
  if (!membership) return null;

  return {
    user,
    project: {
      id: project.id,
      title: project.title,
      organizationId: project.organizationId,
      organizationSlug: project.organization.slug,
      updatedAt: project.updatedAt,
      pageCount: project.pageCount,
    },
    role: membership.role as MembershipRole,
  };
}

export function canEdit(role: MembershipRole): boolean {
  return role === "OWNER" || role === "ADMIN" || role === "EDITOR";
}

export function toOrgContext(access: ProjectAccess): OrgContext {
  return {
    user: access.user,
    organization: {
      id: access.project.organizationId,
      name: "",
      slug: access.project.organizationSlug,
      plan: "",
    },
    role: access.role,
  };
}
