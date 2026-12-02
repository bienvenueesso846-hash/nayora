import Link from "next/link";
import { signOut } from "@/auth";
import { requireOrg } from "@/lib/auth/session";
import { SidebarNav } from "@/components/studio/SidebarNav";
import { initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudioLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { orgSlug: string };
}) {
  const ctx = await requireOrg(params.orgSlug);

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <div className="flex min-h-screen bg-paper-50">
      <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col justify-between bg-ink-950 px-4 py-6">
        <div>
          <Link href={`/${ctx.organization.slug}`} className="block px-3">
            <p className="font-display text-[1.2rem] font-bold tracking-tight text-paper-50">
              NAYORA
            </p>
            <p className="mt-1 truncate text-[0.7rem] text-paper-200/50">
              {ctx.organization.name}
            </p>
          </Link>

          <div className="mx-3 my-5 h-px bg-paper-50/10" />

          <SidebarNav orgSlug={ctx.organization.slug} />
        </div>

        <div>
          <div className="mx-3 mb-4 rounded border border-paper-50/10 px-3 py-2">
            <p className="font-mono text-[0.55rem] uppercase tracking-[0.14em] text-paper-200/40">
              Offre
            </p>
            <p className="mt-1 text-caption text-paper-100">
              {ctx.organization.plan === "STARTER" ? "Essai Studio" : ctx.organization.plan}
            </p>
          </div>

          <div className="flex items-center gap-2.5 rounded px-3 py-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-brass-500/15 font-mono text-[0.65rem] font-bold text-brass-300">
              {initials(ctx.user.name, ctx.user.email)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-caption text-paper-100">
                {ctx.user.name ?? ctx.user.email}
              </p>
              <p className="truncate font-mono text-[0.55rem] uppercase tracking-[0.1em] text-paper-200/40">
                {ctx.role.toLowerCase()}
              </p>
            </div>
          </div>

          <form action={logout}>
            <button
              type="submit"
              className="mt-1 w-full rounded px-3 py-1.5 text-left text-caption text-paper-200/50 transition-colors hover:bg-paper-50/[0.06] hover:text-paper-100"
            >
              Se déconnecter
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
