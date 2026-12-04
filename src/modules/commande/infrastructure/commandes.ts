import { withUser } from "@/lib/db/prisma";
import { confirmerPaiement } from "@/modules/commande/domain/commande";
import { PLANS, type PlanId } from "@/modules/commande/domain/offre";
import { creerPaiement, lireTransaction } from "./fedapay";

/** Ouvre un paiement, en réutilisant la commande impayée du même plan. */
export async function ouvrirPaiement(user: { id: string; email: string }, plan: PlanId, retour: string): Promise<string> {
  const commande = await withUser(user.id, async (db) => {
    const existante = await db.commande.findFirst({ where: { userId: user.id, plan, payee: false } });
    return existante ?? db.commande.create({ data: { userId: user.id, plan } });
  });

  const paiement = await creerPaiement({
    montant: PLANS[plan].prixFcfa,
    email: user.email,
    commandeId: commande.id,
    userId: user.id,
    retour,
  });

  await withUser(user.id, (db) =>
    db.commande.update({ where: { id: commande.id }, data: { transactionIds: { push: paiement.transactionId } } }),
  );
  return paiement.url;
}

/**
 * Relit la transaction chez FedaPay (ni l'URL de retour ni le webhook ne sont crus)
 * puis crédite la commande une seule fois.
 */
export async function validerTransaction(transactionId: string): Promise<boolean> {
  const tx = await lireTransaction(transactionId);
  if (!tx.userId || !tx.commandeId) return false;

  return withUser(tx.userId, async (db) => {
    const c = await db.commande.findFirst({
      where: { id: tx.commandeId, userId: tx.userId, transactionIds: { has: tx.id } },
    });
    if (!c || !(c.plan in PLANS)) return false;
    if (c.payee) return true;

    const suite = confirmerPaiement({ ...c, plan: c.plan as PlanId }, tx);
    if (!suite.payee) return false;

    // Condition `payee: false` : deux confirmations simultanées n'en créditent qu'une.
    await db.commande.updateMany({
      where: { id: c.id, payee: false },
      data: { payee: true, utilisees: suite.utilisees, brouillon: false, payeeAt: new Date() },
    });
    return true;
  });
}
