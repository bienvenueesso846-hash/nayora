import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { estTesteur } from "@/modules/commande/domain/testeur";
import { getSessionUser } from "@/lib/auth/session";
import type { Contenu } from "@/modules/commande/domain/contenu";
import type { Brief } from "@/modules/commande/domain/offre";
import { modifier, trouver } from "@/modules/commande/infrastructure/archive";
import { estPayee } from "@/modules/commande/infrastructure/creations";
import { sceller } from "@/modules/commande/infrastructure/jeton";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };
const erreur = (message: string, status: number) => NextResponse.json({ message }, { status });

/** Reprendre une création depuis n'importe quel appareil. */
export async function GET(_request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return erreur("Connectez-vous.", 401);
  const c = await trouver(user.id, params.id);
  if (!c) return erreur("Création introuvable.", 404);
  const contenu = c.contenu as unknown as Contenu;
  const payee = await estPayee(user.id, c.commandeId, estTesteur(user.email, process.env.EMAILS_TEST));
  return NextResponse.json({
    id: c.id,
    brief: c.brief,
    photos: c.photos,
    jeton: sceller({ userId: user.id, commandeId: c.commandeId, contenu }),
    apercu: { titre: contenu.titre, accroche: contenu.accroche, sommaire: contenu.blocs.map((b) => b.titre) },
    contenu: payee ? contenu : null,
  });
}

/** Enregistre les photos et, sur demande, met en ligne. */
export async function POST(request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) return erreur("Connectez-vous.", 401);
  const c = await trouver(user.id, params.id);
  if (!c) return erreur("Création introuvable.", 404);
  if (!(await estPayee(user.id, c.commandeId, estTesteur(user.email, process.env.EMAILS_TEST)))) return erreur("Paiement non confirmé.", 402);

  const corps = (await request.json().catch(() => null)) as { photos?: unknown; publier?: unknown; graine?: unknown } | null;
  const photos = Array.isArray(corps?.photos)
    ? corps.photos.filter((p): p is string => typeof p === "string" && p.startsWith("data:image/") && p.length < 900_000).slice(0, 4)
    : undefined;
  const brief = c.brief as unknown as Brief;
  const publier = corps?.publier === true;
  if (publier && !(brief.plan === "prestige" && ["pageVente", "magazine"].includes(brief.format))) {
    return erreur("Le lien en ligne est réservé à la page de vente et au magazine du plan Prestige.", 403);
  }
  // Le style choisi par le client doit être celui de la page mise en ligne.
  const graine = typeof corps?.graine === "number" && Number.isSafeInteger(corps.graine) ? corps.graine : undefined;
  const contenu = graine === undefined ? undefined : { ...(c.contenu as Record<string, Prisma.JsonValue>), graine };
  await modifier(user.id, c.id, { ...(contenu ? { contenu: contenu as Prisma.InputJsonValue } : {}), ...(photos?.length ? { photos } : {}), ...(publier ? { publie: true } : {}) });
  return NextResponse.json({ chemin: publier ? `/c/${c.id}` : null });
}
