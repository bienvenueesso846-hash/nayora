import { NextResponse } from "next/server";
import { SchemaModif } from "@/modules/modele/domain/modele";
import { modifierModele, supprimerModele } from "@/modules/modele/infrastructure/modeles";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string } };
const non = (message: string, status: number, extra?: object) => NextResponse.json({ message, ...extra }, { status });

export async function PATCH(request: Request, { params }: Params) {
  const a = await acteurCourant();
  if (!a?.proprietaire) return non("Accès refusé.", 403);
  const p = SchemaModif.safeParse(await request.json().catch(() => null));
  if (!p.success) return non(p.error.issues[0]?.message ?? "Données invalides.", 400);
  const r = await modifierModele(a.proprietaire, params.id, p.data);
  if (r.ok) return NextResponse.json({ ok: true });
  if (r.erreur === "incomplet") return non(`Impossible de publier : il manque ${(r.manques ?? []).join(", ")}.`, 409, { manques: r.manques });
  return non("Modèle introuvable.", 404);
}

export async function DELETE(_r: Request, { params }: Params) {
  const a = await acteurCourant();
  if (!a?.proprietaire) return non("Accès refusé.", 403);
  const r = await supprimerModele(a.proprietaire, params.id);
  return r.ok ? NextResponse.json({ ok: true }) : non("Modèle introuvable.", 404);
}
