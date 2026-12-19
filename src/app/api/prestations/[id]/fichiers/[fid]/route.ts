import { NextResponse } from "next/server";
import { ecrireMorceau, fichierPourTelechargement, fluxFichier, supprimerFichier, terminerFichier } from "@/modules/prestation/infrastructure/fichiers";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";
import { StorageNotConfiguredError } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: { id: string; fid: string } };
const non = (message: string, status: number) => NextResponse.json({ message }, { status });

/** Reçoit un morceau (corps binaire, 3 Mo au plus) : ?n=0, 1, 2… */
export async function PUT(request: Request, { params }: Params) {
  const a = await acteurCourant();
  if (!a) return non("Connectez-vous.", 401);
  const n = Number(new URL(request.url).searchParams.get("n"));
  const corps = Buffer.from(await request.arrayBuffer());
  const ctx = a.proprietaire ?? a.client;
  try {
    const r = await ecrireMorceau(ctx, params.id, params.fid, n, corps);
    return r.ok ? NextResponse.json({ ok: true }) : non("Morceau refusé.", r.erreur === "interdit" ? 403 : r.erreur === "introuvable" ? 404 : 400);
  } catch (error) {
    if (error instanceof StorageNotConfiguredError) return non("Le stockage de fichiers n'est pas configuré.", 503);
    console.error("[prestation] écriture du morceau échouée", error);
    return non("Envoi impossible, réessayez.", 502);
  }
}

/** Marque le fichier complet une fois tous les morceaux envoyés. */
export async function PATCH(_r: Request, { params }: Params) {
  const a = await acteurCourant();
  if (!a) return non("Connectez-vous.", 401);
  const r = await terminerFichier(a.proprietaire ?? a.client, params.id, params.fid);
  return r.ok ? NextResponse.json({ ok: true }) : non("Fichier introuvable.", 404);
}

export async function DELETE(_r: Request, { params }: Params) {
  const a = await acteurCourant();
  if (!a) return non("Connectez-vous.", 401);
  const r = await supprimerFichier(a.proprietaire ?? a.client, params.id, params.fid);
  return r.ok ? NextResponse.json({ ok: true }) : non("Suppression impossible.", r.erreur === "interdit" ? 403 : r.erreur === "non_modifiable" ? 409 : 404);
}

/** Téléchargement : droits vérifiés à chaque requête, jamais d'adresse publique. */
export async function GET(_r: Request, { params }: Params) {
  const a = await acteurCourant();
  if (!a) return non("Connectez-vous.", 401);
  const f = await fichierPourTelechargement(a.proprietaire ?? a.client, params.id, params.fid);
  if (!f) return non("Fichier introuvable.", 404);
  const nomAscii = f.nom.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return new Response(fluxFichier(f), {
    headers: {
      "content-type": "application/octet-stream",
      "content-length": String(f.taille),
      "content-disposition": `attachment; filename="${nomAscii}"; filename*=UTF-8''${encodeURIComponent(f.nom)}`,
      "x-content-type-options": "nosniff",
      "cache-control": "private, no-store",
    },
  });
}
