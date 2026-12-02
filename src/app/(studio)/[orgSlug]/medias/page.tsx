import { asTenant, requireOrg } from "@/lib/auth/session";
import { storage } from "@/lib/storage";

/**
 * Médiathèque de l'organisation.
 *
 * Deux choix qui se voient à l'usage :
 *
 * 1. La vignette servie est la rendition `thumb` (320 px), pas l'original. Une
 *    grille de vingt images ne doit pas télécharger vingt fichiers de 2 400 px.
 * 2. Le fond de chaque case est la couleur moyenne extraite à l'import, avant
 *    même que la vignette n'arrive. Pas de rectangle gris, pas de saut de mise
 *    en page — la case a déjà sa teinte définitive.
 *
 * Le filtre passe par l'URL (`?q=`) plutôt que par un état client : la page
 * reste un composant serveur, sans JavaScript envoyé au navigateur.
 */
export default async function MediaLibraryPage({
  params,
  searchParams,
}: {
  params: { orgSlug: string };
  searchParams: { q?: string };
}) {
  const ctx = await requireOrg(params.orgSlug);
  const query = (searchParams.q ?? "").trim().slice(0, 80);

  const assets = await asTenant(ctx, (db) =>
    db.asset.findMany({
      where: {
        organizationId: ctx.organization.id,
        deletedAt: null,
        kind: "IMAGE",
        ...(query ? { originalFilename: { contains: query, mode: "insensitive" } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 60,
      select: {
        id: true,
        originalFilename: true,
        width: true,
        height: true,
        byteSize: true,
        blurhash: true,
        metadata: true,
        createdAt: true,
        renditions: {
          orderBy: { width: "asc" },
          select: { width: true, storageKey: true },
        },
      },
    }),
  );

  const store = storage();

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-brass-400">
            Médiathèque
          </p>
          <h1 className="mt-2 font-display text-3xl text-paper-50">
            {assets.length} visuel{assets.length > 1 ? "s" : ""}
            {query ? ` pour « ${query} »` : ""}
          </h1>
        </div>

        <form action="" method="get" className="flex gap-2">
          <label className="sr-only" htmlFor="q">
            Rechercher un fichier
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={query}
            placeholder="Nom du fichier"
            className="w-52 rounded border border-white/15 bg-ink-900 px-3 py-1.5 text-caption text-paper-100 outline-none focus:border-brass-500/60"
          />
          <button
            type="submit"
            className="rounded border border-white/15 px-3 py-1.5 text-caption text-paper-100 hover:bg-white/10"
          >
            Filtrer
          </button>
        </form>
      </header>

      {assets.length === 0 ? (
        <p className="mt-10 rounded border border-white/10 bg-white/[0.02] px-4 py-6 text-body text-paper-200/60">
          Aucun visuel {query ? "ne correspond à cette recherche" : "pour le moment"}. Importez une
          image depuis l&apos;éditeur pour la voir apparaître ici.
        </p>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {assets.map((asset) => {
            const thumb = asset.renditions.find((rendition) => rendition.width <= 320);
            const metadata = (asset.metadata ?? {}) as { placeholderColor?: string };
            const tint = metadata.placeholderColor ?? "#1B1F2A";

            return (
              <li key={asset.id} className="group">
                <div
                  className="relative aspect-[4/3] overflow-hidden rounded border border-white/10"
                  style={{ backgroundColor: tint }}
                >
                  {thumb ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={store.publicUrl(thumb.storageKey)}
                      alt={asset.originalFilename}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : null}
                </div>
                <p className="mt-2 truncate text-caption text-paper-100" title={asset.originalFilename}>
                  {asset.originalFilename}
                </p>
                <p className="font-mono text-[0.6rem] text-paper-200/40">
                  {asset.width ?? "?"}×{asset.height ?? "?"} ·{" "}
                  {Math.round(Number(asset.byteSize) / 1024)} Ko ·{" "}
                  {asset.renditions.length} rendition{asset.renditions.length > 1 ? "s" : ""}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
