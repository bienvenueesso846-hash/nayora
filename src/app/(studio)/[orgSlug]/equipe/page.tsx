import { revalidatePath } from "next/cache";
import type { MembershipRole } from "@prisma/client";
import { asTenant, requireOrg } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { capabilitiesOf, type MembershipRole as DomainRole } from "@/lib/db/tenant-context";
import { formatDate, initials } from "@/lib/utils";

export const metadata = { title: "Équipe" };
export const dynamic = "force-dynamic";

const ROLE_LABEL: Record<string, string> = {
  OWNER: "Propriétaire",
  ADMIN: "Administrateur",
  EDITOR: "Éditeur",
  REVIEWER: "Validateur",
  CLIENT: "Client final",
};

export default async function TeamPage({ params }: { params: { orgSlug: string } }) {
  const ctx = await requireOrg(params.orgSlug);
  const canManage = ctx.role === "OWNER" || ctx.role === "ADMIN";

  const members = await asTenant(ctx, () =>
    prisma.membership.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        role: true,
        isBilling: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true, lastSeenAt: true } },
      },
    }),
  );

  async function changeRole(formData: FormData) {
    "use server";
    const current = await requireOrg(params.orgSlug);
    if (current.role !== "OWNER" && current.role !== "ADMIN") return;

    const membershipId = String(formData.get("membershipId") ?? "");
    const role = String(formData.get("role") ?? "") as MembershipRole;
    if (!membershipId || !(role in ROLE_LABEL)) return;
    // On ne retire jamais le dernier propriétaire : l'organisation deviendrait
    // orpheline, sans personne pour payer ni transférer.
    if (role !== "OWNER") {
      const owners = await asTenant(current, () =>
        prisma.membership.count({ where: { role: "OWNER" } }),
      );
      const target = await asTenant(current, () =>
        prisma.membership.findUnique({ where: { id: membershipId }, select: { role: true } }),
      );
      if (target?.role === "OWNER" && owners <= 1) return;
    }

    await asTenant(current, () =>
      prisma.membership.update({ where: { id: membershipId }, data: { role } }),
    );
    revalidatePath(`/${current.organization.slug}/equipe`);
  }

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <p className="nayora-label">Équipe</p>
      <h1 className="mt-2 font-display text-[2rem] font-bold leading-tight text-ink-950">
        Accès et rôles
      </h1>
      <p className="mt-2 max-w-xl text-body text-ink-600">
        Cinq rôles, des capacités explicites. Un client final ne peut pas publier ; un validateur
        ne peut pas facturer.
      </p>

      <div className="mt-8 overflow-hidden rounded-lg border border-ink-900/10 bg-white">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-ink-900/10 bg-paper-100/60">
              <th className="px-4 py-2.5 nayora-label">Membre</th>
              <th className="px-4 py-2.5 nayora-label">Rôle</th>
              <th className="px-4 py-2.5 nayora-label">Depuis</th>
              <th className="px-4 py-2.5 nayora-label">Capacités</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-900/[0.07]">
            {members.map((member) => {
              const capabilities = capabilitiesOf(member.role as DomainRole);
              const flags = [
                capabilities.canEdit && "édite",
                capabilities.canPublish && "publie",
                capabilities.canInvite && "invite",
                capabilities.canBill && "facture",
              ].filter(Boolean) as string[];

              return (
                <tr key={member.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-ink-900/5 font-mono text-[0.6rem] font-semibold text-ink-600">
                        {initials(member.user.name, member.user.email)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-body text-ink-950">
                          {member.user.name ?? "—"}
                          {member.isBilling ? (
                            <span className="ml-2 font-mono text-[0.5rem] uppercase tracking-[0.1em] text-brass-600">
                              facturation
                            </span>
                          ) : null}
                        </p>
                        <p className="truncate text-[0.7rem] text-ink-500">{member.user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {canManage && member.user.id !== ctx.user.id ? (
                      <form action={changeRole} className="flex items-center gap-1.5">
                        <input type="hidden" name="membershipId" value={member.id} />
                        <select
                          name="role"
                          defaultValue={member.role}
                          className="rounded border border-ink-900/15 bg-transparent px-2 py-1 text-caption"
                        >
                          {Object.entries(ROLE_LABEL).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className="text-caption text-ink-500 hover:text-ink-950">
                          ✓
                        </button>
                      </form>
                    ) : (
                      <span className="text-caption text-ink-700">{ROLE_LABEL[member.role]}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-caption text-ink-500">
                    {formatDate(member.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {flags.map((flag) => (
                        <span
                          key={flag}
                          className="rounded bg-ink-900/5 px-1.5 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.08em] text-ink-600"
                        >
                          {flag}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-5 text-caption text-ink-500">
        Les invitations par e-mail arrivent à l'étape suivante. En attendant, ajoutez un membre en
        l'invitant à créer son atelier, puis rattachez-le côté base.
      </p>
    </main>
  );
}
