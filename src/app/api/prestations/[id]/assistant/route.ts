import { NextResponse } from "next/server";
import { limite } from "@/lib/limite";
import { questionsCommande } from "@/modules/prestation/infrastructure/assistant";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Questions de l'assistant sur une demande en cours (règles d'abord, modèle seulement s'il est activé). */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const a = await acteurCourant();
  if (!a) return NextResponse.json({ message: "Connectez-vous." }, { status: 401 });
  if (!limite(`assistant:${a.user.id}`, 20, 60 * 60 * 1000)) return NextResponse.json({ message: "Trop de demandes, réessayez dans un moment." }, { status: 429 });
  const corps = (await request.json().catch(() => null)) as { reponse?: unknown } | null;
  const r = await questionsCommande(a.user.id, params.id, typeof corps?.reponse === "string" ? corps.reponse : undefined);
  if (!r.ok) return NextResponse.json({ message: r.erreur === "introuvable" ? "Commande introuvable." : "Cette commande n'est plus modifiable." }, { status: r.erreur === "introuvable" ? 404 : 409 });
  return NextResponse.json({ questions: r.questions, complet: r.complet, ia: r.ia, indisponible: r.indisponible });
}
