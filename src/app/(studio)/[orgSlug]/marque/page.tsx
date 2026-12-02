import { asTenant, requireOrg } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const metadata = { title: "Identité" };
export const dynamic = "force-dynamic";

interface BrandColor {
  name?: string;
  hex?: string;
  cmyk?: number[];
  role?: string;
}

export default async function BrandPage({ params }: { params: { orgSlug: string } }) {
  const ctx = await requireOrg(params.orgSlug);

  const kits = await asTenant(ctx, () =>
    prisma.brandKit.findMany({
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      select: { id: true, name: true, isDefault: true, colors: true, fonts: true, updatedAt: true },
    }),
  );

  return (
    <main className="mx-auto max-w-4xl px-8 py-10">
      <p className="nayora-label">Identité</p>
      <h1 className="mt-2 font-display text-[2rem] font-bold leading-tight text-ink-950">
        Brand kit
      </h1>
      <p className="mt-2 max-w-xl text-body text-ink-600">
        Les couleurs et polices verrouillées ici sont proposées par défaut dans chaque nouveau
        document. Une charte qui vit dans un PDF ne sert à rien.
      </p>

      <div className="mt-8 space-y-4">
        {kits.map((kit) => {
          const colors = Array.isArray(kit.colors) ? (kit.colors as BrandColor[]) : [];
          const fonts = Array.isArray(kit.fonts) ? (kit.fonts as Array<Record<string, unknown>>) : [];

          return (
            <article key={kit.id} className="rounded-lg border border-ink-900/10 bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-title font-bold text-ink-950">{kit.name}</h2>
                {kit.isDefault ? (
                  <span className="rounded-full bg-brass-500/15 px-2 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.12em] text-brass-700">
                    par défaut
                  </span>
                ) : null}
              </div>

              <div className="mt-5">
                <p className="nayora-label">Palette</p>
                {colors.length === 0 ? (
                  <p className="mt-2 text-caption text-ink-500">
                    Aucune couleur définie. Ajoutez-en depuis l'éditeur (à venir : import de charte).
                  </p>
                ) : (
                  <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {colors.map((color, index) => (
                      <li key={index} className="overflow-hidden rounded border border-ink-900/10">
                        <div className="h-12" style={{ backgroundColor: color.hex ?? "#EDE5D7" }} />
                        <div className="px-2 py-1.5">
                          <p className="text-[0.7rem] font-medium text-ink-900">
                            {color.name ?? "Couleur"}
                          </p>
                          <p className="font-mono text-[0.6rem] uppercase text-ink-500">
                            {color.hex ?? "—"}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-5">
                <p className="nayora-label">Typographies</p>
                {fonts.length === 0 ? (
                  <p className="mt-2 text-caption text-ink-500">
                    Georgia (titres) · Helvetica (textes) — valeurs par défaut de l'atelier.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1">
                    {fonts.map((font, index) => (
                      <li key={index} className="text-caption text-ink-600">
                        {String(font.family ?? "—")}
                        {font.role ? ` · ${String(font.role)}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
