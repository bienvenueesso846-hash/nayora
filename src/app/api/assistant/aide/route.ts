import { NextResponse } from "next/server";
import { limite } from "@/lib/limite";
import { FAQ, chercherFaq } from "@/modules/prestation/domain/assistant";
import { repondreLibrement } from "@/modules/prestation/infrastructure/assistant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Explique le fonctionnement du site. Le FAQ répond d'abord (gratuit) ; le modèle n'intervient que s'il est activé. */
export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "inconnue";
  if (!limite(`aide:${ip}`, 20, 10 * 60 * 1000)) return NextResponse.json({ message: "Trop de questions, réessayez dans un moment." }, { status: 429 });
  const corps = (await request.json().catch(() => null)) as { question?: unknown } | null;
  const question = typeof corps?.question === "string" ? corps.question.trim() : "";
  if (question.length < 2 || question.length > 500) return NextResponse.json({ message: "Posez votre question en une phrase." }, { status: 400 });

  const faq = chercherFaq(question);
  if (faq) return NextResponse.json({ reponse: faq.reponse, source: "faq" });
  const libre = await repondreLibrement(question);
  if (libre) return NextResponse.json({ reponse: libre, source: "ia" });
  return NextResponse.json({
    reponse: "Je n'ai pas cette information. Voici ce que je peux vous expliquer :",
    source: "aucune",
    suggestions: FAQ.map((f) => f.question),
  });
}
