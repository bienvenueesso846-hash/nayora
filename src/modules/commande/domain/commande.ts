/**
 * Cycle de vie d'une commande et de ses crédits.
 *
 * Règle produit : le client crée, puis paie pour voir. La première création est
 * donc préparée avant paiement ; payer la débloque et en décompte le coût.
 * `utilisees` compte les crédits consommés (ou, avant paiement, le coût du brouillon).
 */
import { COUTS, PLANS, type FormatId, type PlanId } from "./offre";

export interface Commande {
  readonly plan: PlanId;
  readonly payee: boolean;
  readonly utilisees: number;
  readonly brouillon: boolean;
}

export function nouvelleCommande(plan: PlanId): Commande {
  return { plan, payee: false, utilisees: 0, brouillon: false };
}

/** Crédits encore disponibles (0 tant que la commande n'est pas payée). */
export function solde(c: Commande): number {
  return c.payee ? PLANS[c.plan].credits - c.utilisees : 0;
}

/** Avant paiement : un seul brouillon, pour ne pas offrir de générations gratuites. */
export function peutCreer(c: Commande, format: FormatId): boolean {
  return c.payee ? solde(c) >= COUTS[format] : !c.brouillon;
}

export function creer(c: Commande, format: FormatId): Commande {
  if (!peutCreer(c, format)) throw new Error("Crédits insuffisants : un nouveau paiement est nécessaire.");
  return c.payee ? { ...c, utilisees: c.utilisees + COUTS[format] } : { ...c, brouillon: true, utilisees: COUTS[format] };
}

/**
 * Confirmation de paiement, à partir d'une transaction relue côté serveur.
 * Idempotente : un webhook rejoué ne doit jamais redonner de crédits.
 */
export function confirmerPaiement(c: Commande, tx: { status: string; amount: number }): Commande {
  if (c.payee || tx.status !== "approved" || tx.amount < PLANS[c.plan].prixFcfa) return c;
  return { ...c, payee: true, utilisees: c.brouillon ? c.utilisees : 0, brouillon: false };
}
