import { NextResponse } from "next/server";
import { annuler } from "@/modules/prestation/infrastructure/prestations";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_r: Request, { params }: { params: { id: string } }) {
  const a = await acteurCourant();
  if (!a) return NextResponse.json({ message: "Connectez-vous." }, { status: 401 });
  const r = await annuler(a.user.id, params.id);
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ message: "Cette commande ne peut plus être annulée." }, { status: 409 });
}
