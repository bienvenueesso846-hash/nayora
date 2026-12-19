import { NextResponse } from "next/server";
import { enregistrerBrief, lireClient } from "@/modules/prestation/infrastructure/prestations";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

export async function GET(_r: Request, { params }: Params) {
  const a = await acteurCourant();
  if (!a) return NextResponse.json({ message: "Connectez-vous." }, { status: 401 });
  const v = await lireClient(a.user.id, params.id);
  if (!v) return NextResponse.json({ message: "Commande introuvable." }, { status: 404 });
  return NextResponse.json(v);
}

/** Enregistre la demande (brouillon ou à payer, jamais une fois la fabrication commencée). */
export async function PUT(request: Request, { params }: Params) {
  const a = await acteurCourant();
  if (!a) return NextResponse.json({ message: "Connectez-vous." }, { status: 401 });
  const corps = (await request.json().catch(() => null)) as { brief?: unknown } | null;
  const r = await enregistrerBrief(a.user.id, params.id, corps?.brief);
  if (!r.ok) return NextResponse.json({ message: r.erreur === "introuvable" ? "Commande introuvable." : "Cette commande n'est plus modifiable." }, { status: r.erreur === "introuvable" ? 404 : 409 });
  return NextResponse.json({ ok: true });
}
