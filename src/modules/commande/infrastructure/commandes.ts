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

/** Ce que la relève a réellement constaté — pour ne jamais échouer en silence. */
export type EtatPaiement = "payee" | "refusee" | "attente" | "inconnue";

/** Statuts FedaPay qui signifient un refus, pas une attente. */
const REFUS = new Set(["declined", "canceled", "cancelled", "expired", "failed"]);

/**
 * Relit la transaction chez FedaPay (ni l'URL de retour ni le webhook ne sont crus)
 * puis crédite la commande une seule fois.
 */
export async function validerTransaction(transactionId: string): Promise<EtatPaiement> {
  if (!/^\d+$/.test(transactionId)) return "inconnue";

  let tx;
  try {
    tx = await lireTransaction(transactionId);
  } catch (error) {
    console.error("[paiement] lecture FedaPay impossible", transactionId, error);
    return "inconnue";
  }
  if (!tx.userId || !tx.commandeId) return "inconnue";

  return withUser(tx.userId, async (db) => {
    const c = await db.commande.findFirst({
      where: { id: tx.commandeId, userId: tx.userId, transactionIds: { has: tx.id } },
    });
    // La transaction existe chez FedaPay mais ne correspond à aucune commande :
    // on ne crédite pas, et on le dit.
    if (!c || !(c.plan in PLANS)) return "inconnue" as const;
    if (c.payee) return "payee" as const;

    const suite = confirmerPaiement({ ...c, plan: c.plan as PlanId }, tx);
    if (!suite.payee) {
      // En réel, le guichet FedaPay n'affiche qu'« Une erreur s'est produite ».
      // Le motif exploitable (code opérateur, mode, message) est dans la transaction.
      console.error(
        "[paiement] transaction non confirmée",
        JSON.stringify({
          id: tx.id,
          status: tx.status,
          attendu: PLANS[c.plan as PlanId].prixFcfa,
          recu: tx.amount,
          mode: tx.brut.mode ?? null,
          motif: tx.brut.last_error_code ?? tx.brut.reason ?? null,
          message: tx.brut.last_error_message ?? null,
        }),
      );
      return (REFUS.has(tx.status) ? "refusee" : "attente") as EtatPaiement;
    }

    // Condition `payee: false` : deux confirmations simultanées n'en créditent qu'une.
    await db.commande.updateMany({
      where: { id: c.id, payee: false },
      data: { payee: true, utilisees: suite.utilisees, brouillon: false, payeeAt: new Date() },
    });
    return "payee" as const;
  });
}
