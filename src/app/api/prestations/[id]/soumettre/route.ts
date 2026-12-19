import { NextResponse } from "next/server";
import { soumettre } from "@/modules/prestation/infrastructure/prestations";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Vérifie que la demande est complète, puis la rend payable. */
export async function POST(_r: Request, { params }: { params: { id: string } }) {
  const a = await acteurCourant();
  if (!a) return NextResponse.json({ message: "Connectez-vous." }, { status: 401 });
  const r = await soumettre(a.user.id, params.id);
  if (r.ok) return NextResponse.json({ ok: true });
  if (r.erreur === "brief_incomplet") return NextResponse.json({ message: "La demande est incomplète.", details: r.details ?? [] }, { status: 422 });
  return NextResponse.json({ message: r.erreur === "introuvable" ? "Commande introuvable." : "Cette commande n'est plus modifiable." }, { status: r.erreur === "introuvable" ? 404 : 409 });
}
