import Link from "next/link";
import { redirect } from "next/navigation";
import type { ProjectType } from "@prisma/client";
import { asTenant, requireOrg } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { createProject } from "@/modules/project/application/create-project";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Projets" };
export const dynamic = "force-dynamic";

const TYPES: Array<{ value: ProjectType; label: string }> = [
  { value: "FLYER", label: "Flyer" },
  { value: "BROCHURE", label: "Brochure" },
  { value: "MAGAZINE", label: "Magazine" },
  { value: "REPORT", label: "Rapport" },
  { value: "CATALOG", label: "Catalogue" },
  { value: "MENU", label: "Menu" },
];

export default async function ProjectsPage({ params }: { params: { orgSlug: string } }) {
  const ctx = await requireOrg(params.orgSlug);

  const projects = await asTenant(ctx, () =>
    prisma.project.findMany({
      where: { deletedAt: null },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        type: true,
        status: true,
        pageCount: true,
        updatedAt: true,
        publication: { select: { publicId: true, status: true, viewCount: true } },
      },
    }),
  );

  async function create(formData: FormData) {
    "use server";
    const current = await requireOrg(params.orgSlug);
    const title = String(formData.get("title") ?? "").trim();
    const type = String(formData.get("type") ?? "FLYER") as ProjectType;
    const project = await createProject(current, { title, type });
    redirect(`/${current.organization.slug}/projets/${project.id}/editeur`);
  }

  return (
    <main className="mx-auto max-w-6xl px-8 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="nayora-label">Bibliothèque</p>
          <h1 className="mt-2 font-display text-[2rem] font-bold leading-tight text-ink-950">
            Projets
          </h1>
          <p className="mt-1 text-body text-ink-600">
            {projects.length} document{projects.length > 1 ? "s" : ""} dans cet atelier.
          </p>
        </div>
        <Link href={`/${ctx.organization.slug}/ia`} className="nayora-button-ghost">
          Générer depuis un document
        </Link>
      </header>

      <section className="mt-8 rounded-lg border border-ink-900/10 bg-white p-5">
        <form action={create} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <label htmlFor="title" className="nayora-label">
              Nouveau projet
            </label>
            <input
              id="title"
              name="title"
              required
              minLength={2}
              placeholder="Carte de saison — Maison Truffaut"
              className="nayora-input mt-2"
            />
          </div>
          <div>
            <label htmlFor="type" className="nayora-label">
              Type
            </label>
            <select id="type" name="type" className="nayora-input mt-2 w-40">
              {TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="nayora-button h-[38px]">
            Créer et composer
          </button>
        </form>
      </section>

      {projects.length === 0 ? (
        <p className="mt-10 text-body text-ink-600">
          Aucun projet pour l'instant. Le formulaire ci-dessus crée la première page A4.
        </p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/${ctx.organization.slug}/projets/${project.id}/editeur`}
                className="group block overflow-hidden rounded-lg border border-ink-900/10 bg-white transition-shadow hover:shadow-popover"
              >
                <div className="relative flex h-36 items-center justify-center bg-ink-950">
                  <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #FCFAF6 1px, transparent 0)", backgroundSize: "18px 18px" }} />
                  <div className="relative h-24 w-16 border border-paper-50/20 bg-paper-100/10 p-1.5">
                    <div className="h-1 w-6 bg-brass-500/70" />
                    <div className="mt-1.5 h-px w-full bg-paper-50/20" />
                    <div className="mt-1 h-px w-3/4 bg-paper-50/20" />
                  </div>
                  {project.publication?.status === "LIVE" ? (
                    <span className="absolute right-3 top-3 rounded-full bg-brass-500 px-2 py-0.5 font-mono text-[0.5rem] uppercase tracking-[0.1em] text-ink-950">
                      en ligne
                    </span>
                  ) : null}
                </div>
                <div className="px-4 py-3">
                  <p className="truncate text-body font-medium text-ink-950 group-hover:underline group-hover:decoration-brass-500 group-hover:decoration-2 group-hover:underline-offset-4">
                    {project.title}
                  </p>
                  <p className="mt-1 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-ink-500">
                    {project.pageCount} page{project.pageCount > 1 ? "s" : ""} · {formatDate(project.updatedAt)}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
