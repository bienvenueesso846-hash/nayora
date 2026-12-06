import { NextResponse } from "next/server";
import { estTesteur } from "@/modules/commande/domain/testeur";
import { getSessionUser } from "@/lib/auth/session";
import { LlmNotConfiguredError, LlmRequestError } from "@/lib/ai/provider";
import { FORMATS, PLANS, validerBrief, type Brief } from "@/modules/commande/domain/offre";
import { lister } from "@/modules/commande/infrastructure/archive";
import type { Contenu } from "@/modules/commande/domain/contenu";
import { creerContenu, PaiementRequisError, soldes } from "@/modules/commande/infrastructure/creations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const erreur = (message: string, status: number) => NextResponse.json({ message }, { status });

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return erreur("Connectez-vous pour créer.", 401);

  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  const brief = { plan: s(b?.plan), format: s(b?.format), marque: s(b?.marque), contenu: s(b?.contenu), whatsapp: s(b?.whatsapp), lien: s(b?.lien) } as Brief;
  if (!Object.hasOwn(PLANS, brief.plan) || !Object.hasOwn(FORMATS, brief.format)) return erreur("Choisissez un plan et une création.", 400);
  const problemes = validerBrief(brief);
  if (problemes.length) return erreur(problemes.join(" "), 400);

  const testeur = estTesteur(user.email, process.env.EMAILS_TEST);
  try {
    const r = await creerContenu(user.id, brief, testeur);
    // Avant paiement : seuls le titre et le sommaire quittent le serveur en clair.
    const apercu = { titre: r.contenu.titre, accroche: r.contenu.accroche, sommaire: r.contenu.blocs.map((x) => x.titre) };
    return NextResponse.json({ id: r.id, jeton: r.jeton, apercu, contenu: r.ouvert ? r.contenu : null });
  } catch (error) {
    if (error instanceof PaiementRequisError) return erreur("Crédits insuffisants ou aperçu en attente : payez pour l'ouvrir et recharger vos crédits.", 402);
    console.error("[creation]", error);
    if (error instanceof LlmNotConfiguredError) return erreur("L'IA n'est pas configurée (GROQ_API_KEY).", 503);
    if (error instanceof LlmRequestError && (error.status === 413 || error.status === 429)) {
      return erreur("Texte trop long ou IA saturée. Raccourcissez le texte ou réessayez dans une minute.", 429);
    }
    if (error instanceof LlmRequestError) {
      // Le testeur voit la raison donnée par le fournisseur, pour pouvoir la corriger.
      const detail = testeur ? ` Détail : ${error.message.replace(/^Le fournisseur IA a répondu \d+\. /, "").slice(0, 220)}` : "";
      return erreur(`L'IA n'a pas pu répondre (code ${error.status}). Réessayez dans un instant.${detail}`, 502);
    }
    return erreur("La création a échoué. Réessayez ; votre crédit n'a pas été retiré.", 500);
  }
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ creations: [], credits: 0 });
  const liste = await lister(user.id).catch(() => []);
  const credits = estTesteur(user.email, process.env.EMAILS_TEST) ? null : (await soldes(user.id).catch(() => ({ total: 0 }))).total;
  return NextResponse.json({
    credits,
    creations: liste.map((c) => ({ id: c.id, titre: (c.contenu as unknown as Contenu).titre, date: c.createdAt })),
  });
}
