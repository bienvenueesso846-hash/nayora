import type { Prisma } from "@prisma/client";
import type { EtatPaiement } from "@/modules/commande/infrastructure/commandes";
import { creerPaiement, lireTransaction } from "@/modules/commande/infrastructure/fedapay";
import { lireBrief, validerBrief, type Brief } from "../domain/brief";
import { PRODUITS, estProduit, type ProduitId } from "../domain/catalogue";
import { decider } from "../domain/paiement";
import { brouillonModifiable, estStatut, peutPasser, type Statut } from "../domain/statut";
import { avecClient } from "./acces";
import { basePrisma } from "@/lib/db/prisma";
import { prevenirNouvelleCommande } from "./notifications";

export interface Echange {
  readonly role: "assistant" | "client";
  readonly texte: string;
  readonly at: string;
}

export interface PrestationVue {
  readonly id: string;
  readonly userId: string;
  readonly produit: ProduitId;
  readonly prixFcfa: number;
  readonly statut: Statut;
  readonly brief: Brief;
  readonly echanges: Echange[];
  readonly payeeAt: Date | null;
  readonly livreeAt: Date | null;
  readonly createdAt: Date;
}

type Ligne = {
  id: string;
  userId: string;
  produit: string;
  prixFcfa: number;
  statut: string;
  brief: Prisma.JsonValue;
  echanges: Prisma.JsonValue;
  payeeAt: Date | null;
  livreeAt: Date | null;
  createdAt: Date;
};

export function lireEchanges(brut: unknown): Echange[] {
  if (!Array.isArray(brut)) return [];
  const out: Echange[] = [];
  for (const e of brut) {
    if (e && typeof e === "object") {
      const o = e as Record<string, unknown>;
      if ((o.role === "assistant" || o.role === "client") && typeof o.texte === "string") {
        out.push({ role: o.role, texte: o.texte.slice(0, 4000), at: typeof o.at === "string" ? o.at : "" });
      }
    }
  }
  return out;
}

export function vue(l: Ligne): PrestationVue | null {
  if (!estProduit(l.produit) || !estStatut(l.statut)) return null;
  return {
    id: l.id,
    userId: l.userId,
    produit: l.produit,
    prixFcfa: l.prixFcfa,
    statut: l.statut,
    brief: lireBrief(l.brief),
    echanges: lireEchanges(l.echanges),
    payeeAt: l.payeeAt,
    livreeAt: l.livreeAt,
    createdAt: l.createdAt,
  };
}

const json = (b: Brief): Prisma.InputJsonValue => b as unknown as Prisma.InputJsonValue;

export async function creerBrouillon(userId: string, produit: ProduitId, briefBrut: unknown): Promise<string> {
  const brief = lireBrief(briefBrut);
  const c = await avecClient(userId, (db) =>
    db.prestation.create({ data: { userId, produit, prixFcfa: PRODUITS[produit].prixFcfa, brief: json(brief) } }),
  );
  return c.id;
}

export async function lireClient(userId: string, id: string): Promise<PrestationVue | null> {
  const l = await avecClient(userId, (db) => db.prestation.findFirst({ where: { id, userId } }));
  return l ? vue(l) : null;
}

export async function listerClient(userId: string): Promise<PrestationVue[]> {
  const l = await avecClient(userId, (db) => db.prestation.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 100 }));
  return l.map(vue).filter((v): v is PrestationVue => v !== null);
}

export type Resultat = { ok: true } | { ok: false; erreur: string };

/** Enregistre la demande (modifiable tant que le propriétaire n'a pas commencé). */
export async function enregistrerBrief(userId: string, id: string, briefBrut: unknown): Promise<Resultat> {
  const brief = lireBrief(briefBrut);
  return avecClient(userId, async (db) => {
    const l = await db.prestation.findFirst({ where: { id, userId } });
    const v = l ? vue(l) : null;
    if (!v) return { ok: false as const, erreur: "introuvable" };
    if (!brouillonModifiable(v.statut)) return { ok: false as const, erreur: "non_modifiable" };
    await db.prestation.update({ where: { id }, data: { brief: json(brief) } });
    return { ok: true as const };
  });
}

/** Valide la demande puis la rend payable. */
export async function soumettre(userId: string, id: string): Promise<{ ok: true } | { ok: false; erreur: string; details?: string[] }> {
  return avecClient(userId, async (db) => {
    const l = await db.prestation.findFirst({ where: { id, userId } });
    const v = l ? vue(l) : null;
    if (!v) return { ok: false as const, erreur: "introuvable" };
    if (v.statut === "a_payer") return { ok: true as const };
    if (!peutPasser(v.statut, "a_payer")) return { ok: false as const, erreur: "non_modifiable" };
    const erreurs = validerBrief(v.produit, v.brief);
    if (erreurs.length) return { ok: false as const, erreur: "brief_incomplet", details: erreurs };
    await db.prestation.updateMany({ where: { id, userId, statut: "brouillon" }, data: { statut: "a_payer" } });
    return { ok: true as const };
  });
}

export async function annuler(userId: string, id: string): Promise<Resultat> {
  return avecClient(userId, async (db) => {
    const r = await db.prestation.updateMany({ where: { id, userId, statut: { in: ["brouillon", "a_payer"] } }, data: { statut: "annulee" } });
    return r.count === 1 ? { ok: true as const } : { ok: false as const, erreur: "non_annulable" };
  });
}

/** Ouvre le guichet FedaPay pour une prestation à payer ; le prix vient de la base, jamais du navigateur. */
export async function ouvrirPaiementPrestation(user: { id: string; email: string }, id: string, retour: string): Promise<string | null> {
  const l = await avecClient(user.id, (db) => db.prestation.findFirst({ where: { id, userId: user.id } }));
  const v = l ? vue(l) : null;
  if (!v || v.statut !== "a_payer") return null;
  const p = await creerPaiement({
    montant: v.prixFcfa,
    email: user.email,
    prestationId: v.id,
    userId: user.id,
    retour,
    description: `NAYORA — ${PRODUITS[v.produit].nom}`,
  });
  await avecClient(user.id, (db) => db.prestation.update({ where: { id: v.id }, data: { transactionIds: { push: p.transactionId } } }));
  return p.url;
}

/**
 * Relit la transaction chez FedaPay (ni l'URL de retour ni le webhook ne sont crus),
 * puis marque la prestation payée une seule fois.
 */
export async function validerPaiementPrestation(transactionId: string): Promise<{ etat: EtatPaiement; prestationId: string | null }> {
  const r = await verifierPaiement(transactionId);
  if (r.nouvelle) {
    // Prévenir le propriétaire ne doit jamais défaire un paiement déjà enregistré.
    try {
      const u = await basePrisma.user.findUnique({ where: { id: r.nouvelle.userId }, select: { email: true } });
      await prevenirNouvelleCommande(r.nouvelle, u?.email ?? "un client");
    } catch (error) {
      console.error("[prestation] notification du propriétaire échouée", error);
    }
  }
  return { etat: r.etat, prestationId: r.prestationId };
}

async function verifierPaiement(transactionId: string): Promise<{ etat: EtatPaiement; prestationId: string | null; nouvelle?: PrestationVue }> {
  if (!/^\d+$/.test(transactionId)) return { etat: "inconnue", prestationId: null };
  let tx;
  try {
    tx = await lireTransaction(transactionId);
  } catch (error) {
    console.error("[prestation] lecture FedaPay impossible", transactionId, error);
    return { etat: "inconnue", prestationId: null };
  }
  if (!tx.userId || !tx.prestationId) return { etat: "inconnue", prestationId: null };

  return avecClient(tx.userId, async (db) => {
    const l = await db.prestation.findFirst({ where: { id: tx.prestationId, userId: tx.userId, transactionIds: { has: tx.id } } });
    const v = l ? vue(l) : null;
    if (!v) return { etat: "inconnue" as EtatPaiement, prestationId: null };
    const decision = decider(v.statut, v.prixFcfa, tx);
    if (decision === "deja_payee") return { etat: "payee" as EtatPaiement, prestationId: v.id };
    if (decision !== "marquer_payee") {
      console.error("[prestation] transaction non confirmée", JSON.stringify({ id: tx.id, status: tx.status, attendu: v.prixFcfa, recu: tx.amount, motif: tx.brut.last_error_code ?? tx.brut.reason ?? null }));
      return { etat: (decision === "refusee" ? "refusee" : "attente") as EtatPaiement, prestationId: v.id };
    }
    // Paiement reçu sur une demande annulée entre-temps : on la rouvre, l'argent est encaissé.
    if (v.statut === "annulee") console.error("[prestation] paiement reçu sur une prestation annulée, réactivée", v.id);
    const maj = await db.prestation.updateMany({ where: { id: v.id, statut: { in: ["a_payer", "annulee"] } }, data: { statut: "payee", payeeAt: new Date() } });
    // Deux confirmations simultanées n'en passent qu'une ; on relit pour dire la vérité.
    const apres = await db.prestation.findFirst({ where: { id: v.id, userId: tx.userId } });
    const s = apres ? vue(apres) : null;
    if (s && decider(s.statut, s.prixFcfa, { status: "pending", amount: 0 }) === "deja_payee") {
      return { etat: "payee" as EtatPaiement, prestationId: v.id, ...(maj.count === 1 ? { nouvelle: s } : {}) };
    }
    console.error("[prestation] paiement reçu mais commande non payable", v.id, s?.statut);
    return { etat: "attente" as EtatPaiement, prestationId: v.id };
  });
}

