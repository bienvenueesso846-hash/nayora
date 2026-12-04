import { withUser } from "@/lib/db/prisma";
import { generateJson } from "@/lib/ai/provider";
import { consigne, normaliser, type Contenu } from "@/modules/commande/domain/contenu";
import { PLANS, type Brief } from "@/modules/commande/domain/offre";
import { archiver } from "./archive";
import { sceller } from "./jeton";

export class PaiementRequisError extends Error {}

/** Réserve un crédit (ou l'unique brouillon) avant d'appeler l'IA ; le rend si elle échoue. */
async function reserver(userId: string, plan: Brief["plan"]) {
  return withUser(userId, async (db) => {
    const payee = await db.commande.findFirst({
      where: { userId, plan, payee: true, utilisees: { lt: PLANS[plan].creations } },
      orderBy: { createdAt: "asc" },
    });
    if (payee) {
      const r = await db.commande.updateMany({
        where: { id: payee.id, utilisees: { lt: PLANS[plan].creations } },
        data: { utilisees: { increment: 1 } },
      });
      if (r.count) return { id: payee.id, payee: true };
    }
    const attente =
      (await db.commande.findFirst({ where: { userId, plan, payee: false } })) ??
      (await db.commande.create({ data: { userId, plan } }));
    const r = await db.commande.updateMany({ where: { id: attente.id, brouillon: false, payee: false }, data: { brouillon: true } });
    if (!r.count) throw new PaiementRequisError();
    return { id: attente.id, payee: false };
  });
}

async function rendreCredit(userId: string, r: { id: string; payee: boolean }) {
  await withUser(userId, (db) =>
    db.commande.update({ where: { id: r.id }, data: r.payee ? { utilisees: { decrement: 1 } } : { brouillon: false } }),
  );
}

export async function creerContenu(userId: string, brief: Brief): Promise<{ id: string | null; jeton: string; contenu: Contenu; ouvert: boolean }> {
  const reservation = await reserver(userId, brief.plan);
  try {
    const reponse = await generateJson(
      consigne(brief.format),
      `Marque : ${brief.marque}\n\nTexte du client :\n${brief.contenu}`,
      { maxTokens: 6000, temperature: 0.6, signal: AbortSignal.timeout(50_000) },
    );
    const contenu = normaliser(JSON.parse(reponse.text));
    const id = await archiver(userId, reservation.id, brief, contenu);
    return { id, contenu, ouvert: reservation.payee, jeton: sceller({ userId, commandeId: reservation.id, contenu }) };
  } catch (error) {
    await rendreCredit(userId, reservation);
    throw error;
  }
}

/** Un crédit payé disponible, ou l'unique brouillon encore libre. */
export async function peutGenerer(userId: string, plan: Brief["plan"]): Promise<boolean> {
  const commandes = await withUser(userId, (db) => db.commande.findMany({ where: { userId, plan } }));
  if (commandes.some((c) => c.payee && c.utilisees < PLANS[plan].creations)) return true;
  return !commandes.some((c) => !c.payee && c.brouillon);
}

export async function estPayee(userId: string, commandeId: string): Promise<boolean> {
  const c = await withUser(userId, (db) => db.commande.findFirst({ where: { id: commandeId, userId, payee: true } }));
  return Boolean(c);
}
