import { NextResponse } from "next/server";
import { paiementOuvert } from "@/modules/commande/infrastructure/fedapay";
import { ouvrirPaiementPrestation } from "@/modules/prestation/infrastructure/prestations";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Ouvre le paiement FedaPay. Le montant est celui enregistré dans la commande, jamais celui du navigateur. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  if (!paiementOuvert()) return NextResponse.json({ message: "Le paiement n'est pas encore ouvert." }, { status: 503 });
  const a = await acteurCourant();
  if (!a) return NextResponse.json({ message: "Connectez-vous." }, { status: 401 });
  try {
    const retour = new URL("/api/paiement/retour", process.env.NEXT_PUBLIC_APP_URL ?? request.url).toString();
    const url = await ouvrirPaiementPrestation(a.user, params.id, retour);
    if (!url) return NextResponse.json({ message: "Cette commande n'est pas à payer." }, { status: 409 });
    return NextResponse.json({ url });
  } catch (error) {
    console.error("[prestation] ouverture du paiement échouée", error);
    return NextResponse.json({ message: "Le paiement est momentanément indisponible." }, { status: 502 });
  }
}
