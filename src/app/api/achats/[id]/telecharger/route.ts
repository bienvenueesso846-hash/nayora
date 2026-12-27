import { livraison } from "@/modules/modele/infrastructure/achats";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Télécharge le ZIP d'un achat PAYÉ par la personne connectée. */
export async function GET(_r: Request, { params }: { params: { id: string } }) {
  const a = await acteurCourant().catch(() => null);
  if (!a) return new Response("Connectez-vous.", { status: 401 });
  const l = await livraison(a.user.id, params.id).catch((error) => {
    console.error("[achat] livraison impossible", params.id, error);
    return null;
  });
  if (!l) return new Response("Introuvable, ou pas encore payé.", { status: 404 });
  return new Response(new Uint8Array(l.donnees), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${l.nom}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
