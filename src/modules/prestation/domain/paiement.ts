import type { Statut } from "./statut";

/** Statuts FedaPay qui signifient un refus, pas une attente. */
const REFUS = new Set(["declined", "canceled", "cancelled", "expired", "failed"]);

export type Decision = "marquer_payee" | "deja_payee" | "refusee" | "attente";

/**
 * Que faire d'une transaction relue chez FedaPay ?
 * Le montant doit couvrir le prix enregistré dans la commande (pas celui du navigateur),
 * et une confirmation rejouée ne change rien (idempotence).
 */
export function decider(statut: Statut, prixFcfa: number, tx: { status: string; amount: number }): Decision {
  if (statut === "payee" || statut === "en_cours" || statut === "livree") return "deja_payee";
  if (tx.status === "approved" && tx.amount >= prixFcfa) return "marquer_payee";
  return REFUS.has(tx.status) ? "refusee" : "attente";
}
