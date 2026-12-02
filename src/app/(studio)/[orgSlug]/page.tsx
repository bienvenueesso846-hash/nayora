import Link from "next/link";
import { asTenant, requireOrg } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = {
  FLYER: "Flyer",
  BROCHURE: "Brochure",
  MAGAZINE: "Magazine",
  REPORT: "Rapport",
  CATALOG: "Catalogue",
  MENU: "Menu",
  PRESENTATION: "Présentation",
};

export default async function DashboardPage({ params }: { params: { orgSlug: string } }) {
  const ctx = await requireOrg(params.orgSlug);

  const { projects, published, views, recent } = await asTenant(ctx, async () => {
    const [projects, published, views, recent] = await Promise.all([
      prisma.project.count({ where: { deletedAt: null } }),
      prisma.publication.count({ where: { status: "LIVE" } }),
      prisma.publication.aggregate({ _sum: { viewCount: true } }),
      prisma.project.findMany({
        where: { deletedAt: null },
        orderBy: { updatedAt: "desc" },
        take: 6,
        select: {
          id: true,
          title: true,
          type: true,
          pageCount: true,
          updatedAt: true,
          status: true,
          publication: { select: { publicId: true, status: true, viewCount: true } },
        },
      }),
    ]);
    return { projects, published, views, recent };
  });

  const kpis = [
    { label: "Projets", value: projects.toString(), hint: "documents en atelier" },
    { label: "Publiés", value: published.toString(), hint: "liens actifs" },
    { label: "Lectures", value: (views._sum.viewCount ?? 0).toString(), hint: "ouvertures cumulées" },
    {
      label: "Pages",
      value: recent.reduce((sum, project) => sum + project.pageCount, 0).toString(),
      hint: "sur les 6 derniers projets",
    },
  ];

  return (
    <main className="mx-auto max-w-6xl px-8 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="nayora-label">Atelier</p>
          <h1 className="mt-2 font-display text-[2rem] font-bold leading-tight text-ink-950">
            Bonjour, {ctx.user.name?.split(" ")[0] ?? "vous"}.
          </h1>
          <p className="mt-1 text-body text-ink-600">
            {ctx.organization.name} — {projects === 0 ? "premier document à composer." : `${projects} projet${projects > 1 ? "s" : ""} en atelier.`}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/${ctx.organization.slug}/ia`} className="nayora-button-ghost">
            Générer depuis un document
          </Link>
          <Link href={`/${ctx.organization.slug}/projets`} className="nayora-button">
            Nouveau projet
          </Link>
        </div>
      </header>

      <section className="mt-9 grid gap-px overflow-hidden rounded-lg border border-ink-900/10 bg-ink-900/10 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="bg-white px-5 py-4">
            <p className="nayora-label">{kpi.label}</p>
            <p className="mt-2 font-display text-[1.75rem] font-bold leading-none text-ink-950">
              {kpi.value}
            </p>
            <p className="mt-2 text-[0.7rem] text-ink-500">{kpi.hint}</p>
          </div>
        ))}
      </section>

      <section className="mt-10">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-title font-bold text-ink-950">Derniers travaux</h2>
          <Link
            href={`/${ctx.organization.slug}/projets`}
            className="text-caption text-ink-600 underline decoration-brass-500 decoration-2 underline-offset-4 hover:text-ink-950"
          >
            Tout voir
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="mt-5 rounded-lg border border-dashed border-ink-900/20 bg-white/60 p-10 text-center">
            <p className="font-display text-title text-ink-950">L'atelier est vide.</p>
            <p className="mx-auto mt-2 max-w-sm text-body text-ink-600">
              Composez un flyer, ou laissez l'IA transformer un rapport en cahier de 6 pages.
            </p>
            <div className="mt-6 flex justify-center gap-2">
              <Link href={`/${ctx.organization.slug}/projets`} className="nayora-button">
                Créer un projet
              </Link>
              <Link href={`/${ctx.organization.slug}/ia`} className="nayora-button-brass">
                Essayer le Studio IA
              </Link>
            </div>
          </div>
        ) : (
          <ul className="mt-5 divide-y divide-ink-900/10 rounded-lg border border-ink-900/10 bg-white">
            {recent.map((project) => (
              <li key={project.id}>
                <Link
                  href={`/${ctx.organization.slug}/projets/${project.id}/editeur`}
                  className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-paper-100/60"
                >
                  <span className="grid h-11 w-9 place-items-center rounded-sm border border-ink-900/15 bg-paper-100 font-mono text-[0.55rem] uppercase text-ink-500">
                    {project.pageCount}p
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-medium text-ink-950">{project.title}</p>
                    <p className="mt-0.5 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-ink-500">
                      {TYPE_LABEL[project.type] ?? project.type} · modifié le {formatDate(project.updatedAt)}
                    </p>
                  </div>
                  <div className="hidden items-center gap-6 sm:flex">
                    <span className="text-caption text-ink-500">
                      {project.publication?.status === "LIVE"
                        ? `${project.publication.viewCount} lectures`
                        : "non publié"}
                    </span>
                    <span
                      className={
                        project.status === "PUBLISHED"
                          ? "rounded-full bg-signal-success/10 px-2 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.1em] text-signal-success"
                          : "rounded-full bg-ink-900/5 px-2 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.1em] text-ink-500"
                      }
                    >
                      {project.status === "PUBLISHED" ? "en ligne" : "brouillon"}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
