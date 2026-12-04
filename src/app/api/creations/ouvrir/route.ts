import { NextResponse } from "next/server";
import { estTesteur } from "@/modules/commande/domain/testeur";
import { getSessionUser } from "@/lib/auth/session";
import { estPayee } from "@/modules/commande/infrastructure/creations";
import { descellerOuNull } from "@/modules/commande/infrastructure/jeton";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ message: "Connectez-vous." }, { status: 401 });
  const b = (await request.json().catch(() => null)) as { jeton?: unknown } | null;
  const s = descellerOuNull(String(b?.jeton ?? ""));
  if (!s || s.userId !== user.id) return NextResponse.json({ message: "Création introuvable." }, { status: 404 });
  if (!(await estPayee(user.id, s.commandeId, estTesteur(user.email, process.env.EMAILS_TEST)))) return NextResponse.json({ message: "Paiement non confirmé." }, { status: 402 });
  return NextResponse.json({ contenu: s.contenu });
}
