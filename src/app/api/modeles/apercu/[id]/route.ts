import { storage } from "@/lib/storage";
import { imageApercu } from "@/modules/modele/infrastructure/modeles";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Image d'aperçu d'un modèle : publique pour les modèles publiés, propriétaire seulement sinon. */
export async function GET(_r: Request, { params }: { params: { id: string } }) {
  const a = await acteurCourant().catch(() => null);
  const img = await imageApercu(params.id, a?.proprietaire ?? null).catch(() => null);
  if (!img) return new Response("Introuvable", { status: 404 });
  try {
    const corps = await storage().get(img.cle);
    return new Response(new Uint8Array(corps), {
      headers: { "content-type": img.type, "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" },
    });
  } catch {
    return new Response("Introuvable", { status: 404 });
  }
}
