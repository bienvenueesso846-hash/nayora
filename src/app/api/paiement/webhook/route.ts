import { NextResponse } from "next/server";
import { validerTransaction } from "@/modules/commande/infrastructure/commandes";
import { validerPaiementAchat } from "@/modules/modele/infrastructure/achats";
import { validerPaiementPrestation } from "@/modules/prestation/infrastructure/prestations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Le contenu reçu sert uniquement d'indice : on n'en lit que l'identifiant,
 * puis la transaction est relue chez FedaPay avec la clé secrète.
 */
export async function POST(request: Request) {
  const corps = (await request.json().catch(() => null)) as { entity?: { id?: unknown } } | null;
  const id = String(corps?.entity?.id ?? "");
  if (!/^\d+$/.test(id)) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const p = await validerPaiementPrestation(id);
    if (p.prestationId) return NextResponse.json({ ok: true });
    const a = await validerPaiementAchat(id);
    if (a.achatId) return NextResponse.json({ ok: true });
    await validerTransaction(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[paiement] webhook échoué", error);
    // 500 : FedaPay réessaiera.
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
