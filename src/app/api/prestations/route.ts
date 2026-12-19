import { NextResponse } from "next/server";
import { estCommandable } from "@/modules/prestation/domain/catalogue";
import { creerBrouillon } from "@/modules/prestation/infrastructure/prestations";
import { tableAbsente } from "@/modules/prestation/infrastructure/acces";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Ouvre un brouillon de commande pour un produit du catalogue. */
export async function POST(request: Request) {
  const a = await acteurCourant();
  if (!a) return NextResponse.json({ message: "Connectez-vous." }, { status: 401 });
  const corps = (await request.json().catch(() => null)) as { produit?: unknown; brief?: unknown } | null;
  if (!estCommandable(corps?.produit)) return NextResponse.json({ message: "Produit inconnu." }, { status: 400 });
  try {
    const id = await creerBrouillon(a.user.id, corps.produit, corps.brief);
    return NextResponse.json({ id });
  } catch (error) {
    if (tableAbsente(error)) return NextResponse.json({ message: "Le service de commande est en cours d'activation." }, { status: 503 });
    console.error("[prestation] création échouée", error);
    return NextResponse.json({ message: "Impossible d'enregistrer la demande." }, { status: 500 });
  }
}
