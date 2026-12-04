import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { PLANS, type PlanId } from "@/modules/commande/domain/offre";
import { ouvrirPaiement } from "@/modules/commande/infrastructure/commandes";
import { paiementOuvert } from "@/modules/commande/infrastructure/fedapay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!paiementOuvert()) return NextResponse.json({ error: "paiement_ferme" }, { status: 503 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "connexion_requise" }, { status: 401 });

  const corps = (await request.json().catch(() => null)) as { plan?: unknown } | null;
  const plan = corps?.plan;
  if (plan !== "essentiel" && plan !== "prestige") {
    return NextResponse.json({ error: "plan_invalide", plans: Object.keys(PLANS) }, { status: 400 });
  }

  try {
    const retour = new URL("/api/paiement/retour", process.env.NEXT_PUBLIC_APP_URL ?? request.url).toString();
    return NextResponse.json({ url: await ouvrirPaiement(user, plan as PlanId, retour) });
  } catch (error) {
    console.error("[paiement] ouverture échouée", error);
    return NextResponse.json({ error: "paiement_indisponible" }, { status: 502 });
  }
}
