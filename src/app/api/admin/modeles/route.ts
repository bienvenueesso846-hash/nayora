import { NextResponse } from "next/server";
import { SchemaModele } from "@/modules/modele/domain/modele";
import { creerModele } from "@/modules/modele/infrastructure/modeles";
import { tableAbsente } from "@/modules/prestation/infrastructure/acces";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Crée un modèle (brouillon). Réservé au propriétaire. */
export async function POST(request: Request) {
  const a = await acteurCourant();
  if (!a?.proprietaire) return NextResponse.json({ message: "Accès refusé." }, { status: 403 });
  const corps = await request.json().catch(() => null);
  const p = SchemaModele.safeParse(corps);
  if (!p.success) return NextResponse.json({ message: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  try {
    const r = await creerModele(a.proprietaire, p.data);
    return r.ok ? NextResponse.json({ id: r.id }) : NextResponse.json({ message: "Création impossible." }, { status: 400 });
  } catch (error) {
    if (tableAbsente(error)) return NextResponse.json({ message: "La migration 20261224200000_modeles n'est pas appliquée." }, { status: 503 });
    console.error("[modeles] création échouée", error);
    return NextResponse.json({ message: "Création impossible." }, { status: 500 });
  }
}
