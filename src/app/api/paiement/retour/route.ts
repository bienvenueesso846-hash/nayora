import { NextResponse } from "next/server";
import { validerTransaction } from "@/modules/commande/infrastructure/commandes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  let paye = false;
  try {
    paye = await validerTransaction(id);
  } catch (error) {
    console.error("[paiement] vérification échouée", error);
  }
  return NextResponse.redirect(new URL(`/creer?paiement=${paye ? "ok" : "attente"}`, request.url));
}
