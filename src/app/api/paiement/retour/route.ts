import { NextResponse } from "next/server";
import { validerTransaction, type EtatPaiement } from "@/modules/commande/infrastructure/commandes";
import { validerPaiementPrestation } from "@/modules/prestation/infrastructure/prestations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PARAM: Record<EtatPaiement, string> = {
  payee: "ok",
  refusee: "refuse",
  attente: "attente",
  inconnue: "inconnue",
};

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  // Une prestation du catalogue d'abord ; sinon l'ancien parcours de plans.
  try {
    const p = await validerPaiementPrestation(id);
    if (p.prestationId) return NextResponse.redirect(new URL(`/commandes/${p.prestationId}?paiement=${PARAM[p.etat]}`, request.url));
  } catch (error) {
    console.error("[paiement] vérification d'une prestation échouée", id, error);
  }
  let etat: EtatPaiement = "inconnue";
  try {
    etat = await validerTransaction(id);
  } catch (error) {
    console.error("[paiement] vérification échouée", id, error);
  }
  return NextResponse.redirect(new URL(`/creer?paiement=${PARAM[etat]}`, request.url));
}
