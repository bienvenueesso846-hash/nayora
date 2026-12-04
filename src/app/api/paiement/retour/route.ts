import { NextResponse } from "next/server";
import { validerTransaction, type EtatPaiement } from "@/modules/commande/infrastructure/commandes";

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
  let etat: EtatPaiement = "inconnue";
  try {
    etat = await validerTransaction(id);
  } catch (error) {
    console.error("[paiement] vérification échouée", id, error);
  }
  return NextResponse.redirect(new URL(`/creer?paiement=${PARAM[etat]}`, request.url));
}
