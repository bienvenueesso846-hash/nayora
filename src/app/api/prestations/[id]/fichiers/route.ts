import { NextResponse } from "next/server";
import { declarerFichier, listerFichiers } from "@/modules/prestation/infrastructure/fichiers";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";
import type { RoleFichier } from "@/modules/prestation/domain/fichiers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MESSAGES: Record<string, [string, number]> = {
  interdit: ["Action non autorisée.", 403],
  fichier_vide: ["Fichier vide.", 400],
  trop_gros: ["Fichier trop volumineux.", 413],
  type_refuse: ["Ce type de fichier n'est pas accepté (images, PDF, Word, Excel, texte, ZIP).", 415],
  introuvable: ["Commande introuvable.", 404],
  depot_ferme: ["Les fichiers ne peuvent plus être ajoutés à cette commande.", 409],
  trop_de_fichiers: ["Dix fichiers au maximum par commande.", 409],
};

export async function GET(_r: Request, { params }: { params: { id: string } }) {
  const a = await acteurCourant();
  if (!a) return NextResponse.json({ message: "Connectez-vous." }, { status: 401 });
  return NextResponse.json(await listerFichiers(a.client, params.id));
}

/** Annonce un fichier : la réponse donne son identifiant et le nombre de morceaux à envoyer. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const a = await acteurCourant();
  if (!a) return NextResponse.json({ message: "Connectez-vous." }, { status: 401 });
  const c = (await request.json().catch(() => null)) as { role?: unknown; nom?: unknown; type?: unknown; taille?: unknown } | null;
  const role: RoleFichier = c?.role === "livraison" ? "livraison" : "client";
  const ctx = role === "livraison" ? a.proprietaire : a.client;
  if (!ctx) return NextResponse.json({ message: "Action non autorisée." }, { status: 403 });
  const r = await declarerFichier(ctx, params.id, role, { nom: String(c?.nom ?? ""), type: String(c?.type ?? ""), taille: Number(c?.taille) });
  if (r.ok) return NextResponse.json({ id: r.id, parts: r.parts });
  const [message, status] = MESSAGES[r.erreur] ?? ["Envoi impossible.", 400];
  return NextResponse.json({ message }, { status });
}
