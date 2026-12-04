import type { Contenu } from "@/modules/commande/domain/contenu";
import type { Brief } from "@/modules/commande/domain/offre";
import { rendre } from "@/modules/commande/domain/rendu";
import { trouverPubliee } from "@/modules/commande/infrastructure/archive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Page publique d'un client. `sandbox` l'isole du reste du site (cookies, session). */
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const c = await trouverPubliee(params.id).catch(() => null);
  if (!c) return new Response("Page introuvable.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const html = rendre(c.contenu as unknown as Contenu, { ...(c.brief as unknown as Brief), photos: c.photos });
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation allow-modals allow-downloads",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex",
    },
  });
}
