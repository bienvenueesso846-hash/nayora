/**
 * Cycle de vie d'une commande et de ses crédits.
 *
 * Règle produit : le client crée, puis paie pour voir. La première création est
 * donc préparée avant paiement ; payer la débloque et la décompte.
 */
import { PLANS, type PlanId } from "./offre";

export interface Commande {
  readonly plan: PlanId;
  readonly payee: boolean;
  readonly utilisees: number;
  readonly brouillon: boolean;
}

export function nouvelleCommande(plan: PlanId): Commande {
  return { plan, payee: false, utilisees: 0, brouillon: false };
}

export function restantes(c: Commande): number {
  return c.payee ? PLANS[c.plan].creations - c.utilisees : 0;
}

/** Avant paiement : un seul brouillon, pour ne pas offrir de générations gratuites. */
export function peutCreer(c: Commande): boolean {
  return c.payee ? restantes(c) > 0 : !c.brouillon;
}

export function creer(c: Commande): Commande {
  if (!peutCreer(c)) throw new Error("Plus de création disponible : un nouveau paiement est nécessaire.");
  return c.payee ? { ...c, utilisees: c.utilisees + 1 } : { ...c, brouillon: true };
}

/**
 * Confirmation de paiement, à partir d'une transaction relue côté serveur.
 * Idempotente : un webhook rejoué ne doit jamais redonner de crédits.
 */
export function confirmerPaiement(c: Commande, tx: { status: string; amount: number }): Commande {
  if (c.payee || tx.status !== "approved" || tx.amount < PLANS[c.plan].prixFcfa) return c;
  return { ...c, payee: true, utilisees: c.brouillon ? 1 : 0, brouillon: false };
}
