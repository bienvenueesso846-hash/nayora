import { NextResponse } from "next/server";
import { paiementOuvert } from "@/modules/commande/infrastructure/fedapay";
import { SchemaAchat } from "@/modules/modele/domain/achat";
import { ouvrirAchat } from "@/modules/modele/infrastructure/achats";
import { tableAbsente } from "@/modules/prestation/infrastructure/acces";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const non = (message: string, status: number) => NextResponse.json({ message }, { status });

/** Ouvre le paiement d'un modèle. Le prix est celui de la base, jamais celui du navigateur. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  if (!paiementOuvert()) return non("Le paiement n'est pas encore ouvert.", 503);
  const a = await acteurCourant();
  if (!a) return non("Connectez-vous pour acheter.", 401);
  const p = SchemaAchat.safeParse(await request.json().catch(() => null));
  if (!p.success) return non(p.error.issues[0]?.message ?? "Nom invalide.", 400);
  try {
    const retour = new URL("/api/paiement/retour", process.env.NEXT_PUBLIC_APP_URL ?? request.url).toString();
    const r = await ouvrirAchat(a.user, params.id, p.data.nomSalon, retour);
    if (!r.ok) return non("Ce modèle n'est pas disponible.", 404);
    return NextResponse.json({ url: r.url });
  } catch (error) {
    if (tableAbsente(error)) return non("La boutique est en cours d'activation. Réessayez dans quelques instants.", 503);
    console.error("[achat] ouverture du paiement échouée", error);
    return non("Le paiement est momentanément indisponible.", 502);
  }
}
