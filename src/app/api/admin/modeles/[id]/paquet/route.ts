import { NextResponse } from "next/server";
import { StorageNotConfiguredError } from "@/lib/storage";
import { MAX_PAQUET } from "@/modules/modele/domain/modele";
import { recevoirPaquet } from "@/modules/modele/infrastructure/modeles";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MESSAGES: Record<string, string> = {
  zip_fin_introuvable: "Ce fichier n'est pas un ZIP valide.",
  zip_corrompu: "Le ZIP est abîmé : recréez-le et réessayez.",
  zip_chiffre: "Le ZIP est protégé par un mot de passe : retirez-le.",
  zip_trop_gros: "Le contenu du ZIP est trop volumineux.",
  zip_trop_d_entrees: "Le ZIP contient trop de fichiers.",
  zip_methode: "Méthode de compression non prise en charge : utilisez un ZIP standard.",
  zip_illisible: "Le ZIP est illisible.",
  paquet_vide: "Aucun fichier reconnu. Noms attendus : demo.xlsx, vierge.xlsx, guide.pdf, apercu-01-Synthese.png…",
  doublon_demo: "Le ZIP contient deux fichiers demo.xlsx.",
  doublon_vierge: "Le ZIP contient deux fichiers vierge.xlsx.",
  doublon_guide: "Le ZIP contient deux fichiers guide.pdf.",
  trop_d_apercus: "Trop d'images d'aperçu (12 au plus).",
  introuvable: "Modèle introuvable.",
};

/** Reçoit le paquet ZIP d'un modèle (corps binaire, 4 Mo au plus). */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const a = await acteurCourant();
  if (!a?.proprietaire) return NextResponse.json({ message: "Accès refusé." }, { status: 403 });
  const declare = Number(request.headers.get("content-length") ?? "0");
  if (declare > MAX_PAQUET) return NextResponse.json({ message: "Paquet trop gros : 4 Mo au plus. Réduisez la taille des images." }, { status: 413 });
  const corps = Buffer.from(await request.arrayBuffer());
  if (corps.length === 0 || corps.length > MAX_PAQUET) return NextResponse.json({ message: "Paquet vide ou trop gros (4 Mo au plus)." }, { status: 413 });
  try {
    const r = await recevoirPaquet(a.proprietaire, params.id, corps);
    if (!r.ok) return NextResponse.json({ message: MESSAGES[r.erreur] ?? "Paquet refusé." }, { status: r.erreur === "introuvable" ? 404 : 400 });
    return NextResponse.json({ ok: true, bilan: r.bilan });
  } catch (error) {
    if (error instanceof StorageNotConfiguredError) return NextResponse.json({ message: "Le stockage de fichiers n'est pas configuré." }, { status: 503 });
    console.error("[modeles] paquet refusé", error);
    return NextResponse.json({ message: "Envoi impossible, réessayez." }, { status: 502 });
  }
}
