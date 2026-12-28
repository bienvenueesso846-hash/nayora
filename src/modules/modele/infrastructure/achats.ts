import { basePrisma } from "@/lib/db/prisma";
import { storage } from "@/lib/storage";
import { creerPaiement, lireTransaction } from "@/modules/commande/infrastructure/fedapay";
import type { EtatPaiement } from "@/modules/commande/infrastructure/commandes";
import { avecClient } from "@/modules/prestation/infrastructure/acces";
import { composerLivraison, decisionAchat, type StatutAchat } from "../domain/achat";
import { cle } from "./modeles";
import { prevenirNouvelAchat } from "./notifications-achat";

export interface AchatVue {
  readonly id: string;
  readonly modeleId: string;
  readonly titre: string;
  readonly nomSalon: string;
  readonly prixFcfa: number;
  readonly statut: StatutAchat;
  readonly payeAt: Date | null;
  readonly createdAt: Date;
}

interface Ligne {
  readonly id: string;
  readonly modeleId: string;
  readonly titre: string;
  readonly nomSalon: string;
  readonly prixFcfa: number;
  readonly statut: string;
  readonly payeAt: Date | null;
  readonly createdAt: Date;
}

const vue = (l: Ligne): AchatVue => ({
  id: l.id,
  modeleId: l.modeleId,
  titre: l.titre,
  nomSalon: l.nomSalon,
  prixFcfa: l.prixFcfa,
  statut: l.statut === "paye" ? "paye" : "a_payer",
  payeAt: l.payeAt,
  createdAt: l.createdAt,
});

/**
 * Crée l'achat d'un modèle PUBLIÉ puis ouvre le guichet FedaPay.
 * Le prix vient de la base, jamais du navigateur.
 */
export async function ouvrirAchat(user: { id: string; email: string }, slugOuId: string, nomSalon: string, retour: string): Promise<{ ok: true; url: string } | { ok: false; erreur: "introuvable" }> {
  const m = await basePrisma.modele.findFirst({ where: { publie: true, OR: [{ id: slugOuId }, { slug: slugOuId }] }, select: { id: true, titre: true, prixFcfa: true } });
  if (!m) return { ok: false, erreur: "introuvable" };
  const achat = await avecClient(user.id, (db) =>
    db.achatModele.create({ data: { userId: user.id, modeleId: m.id, titre: m.titre, nomSalon, prixFcfa: m.prixFcfa } }),
  );
  const p = await creerPaiement({
    montant: achat.prixFcfa,
    email: user.email,
    achatId: achat.id,
    userId: user.id,
    retour,
    description: `NAYORA — ${m.titre}`,
  });
  await avecClient(user.id, (db) => db.achatModele.update({ where: { id: achat.id }, data: { transactionIds: { push: p.transactionId } } }));
  return { ok: true, url: p.url };
}

/** Relit la transaction chez FedaPay (ni le retour ni le webhook ne sont crus), puis marque l'achat payé une seule fois. */
export async function validerPaiementAchat(transactionId: string): Promise<{ etat: EtatPaiement; achatId: string | null }> {
  if (!/^\d+$/.test(transactionId)) return { etat: "inconnue", achatId: null };
  let tx;
  try {
    tx = await lireTransaction(transactionId);
  } catch (error) {
    console.error("[achat] lecture FedaPay impossible", transactionId, error);
    return { etat: "inconnue", achatId: null };
  }
  if (!tx.userId || !tx.achatId) {
    // Pas un achat de modèle (ou métadonnées absentes) : on le dit dans les journaux pour pouvoir diagnostiquer.
    console.error("[achat] transaction sans achat rattaché", JSON.stringify({ id: tx.id, status: tx.status, metaUser: Boolean(tx.userId), metaAchat: Boolean(tx.achatId), metaPrestation: Boolean(tx.prestationId), metaCommande: Boolean(tx.commandeId) }));
    return { etat: "inconnue", achatId: null };
  }

  const r = await avecClient(tx.userId, async (db) => {
    const l = await db.achatModele.findFirst({ where: { id: tx.achatId, userId: tx.userId, transactionIds: { has: tx.id } } });
    const v = l ? vue(l) : null;
    if (!v) {
      console.error("[achat] achat introuvable pour cette transaction", JSON.stringify({ id: tx.id, achatId: tx.achatId }));
      return { etat: "inconnue" as EtatPaiement, achatId: null, nouveau: null };
    }
    const decision = decisionAchat(v.statut, v.prixFcfa, tx);
    if (decision === "deja_paye") return { etat: "payee" as EtatPaiement, achatId: v.id, nouveau: null };
    if (decision !== "marquer_paye") {
      console.error("[achat] transaction non confirmée", JSON.stringify({ id: tx.id, status: tx.status, attendu: v.prixFcfa, recu: tx.amount, motif: tx.brut.last_error_code ?? tx.brut.reason ?? null }));
      return { etat: (decision === "refusee" ? "refusee" : "attente") as EtatPaiement, achatId: v.id, nouveau: null };
    }
    // Deux confirmations simultanées n'en passent qu'une : seule celle qui change l'état prévient le propriétaire.
    const maj = await db.achatModele.updateMany({ where: { id: v.id, statut: "a_payer" }, data: { statut: "paye", payeAt: new Date() } });
    return { etat: "payee" as EtatPaiement, achatId: v.id, nouveau: maj.count === 1 ? v : null };
  });
  if (r.nouveau) {
    // Prévenir le propriétaire ne doit jamais défaire un paiement déjà enregistré.
    try {
      const u = await basePrisma.user.findUnique({ where: { id: tx.userId }, select: { email: true } });
      await prevenirNouvelAchat(r.nouveau, u?.email ?? "un client");
    } catch (error) {
      console.error("[achat] notification du propriétaire échouée", error);
    }
  }
  return { etat: r.etat, achatId: r.achatId };
}

export async function listerAchats(userId: string): Promise<AchatVue[]> {
  const l = await avecClient(userId, (db) => db.achatModele.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 100 }));
  return l.map(vue);
}

export async function lireAchat(userId: string, id: string): Promise<AchatVue | null> {
  const l = await avecClient(userId, (db) => db.achatModele.findFirst({ where: { id, userId } }));
  return l ? vue(l) : null;
}

/** Fichiers livrables d'un achat PAYÉ : démo, vierge à son nom, guide, dans un seul ZIP. */
export async function livraison(userId: string, id: string): Promise<{ nom: string; donnees: Buffer } | null> {
  const r = await avecClient(userId, async (db) => {
    const a = await db.achatModele.findFirst({ where: { id, userId, statut: "paye" } });
    if (!a) return null;
    const fichiers = await db.modeleFichier.findMany({ where: { modeleId: a.modeleId, role: { in: ["demo", "vierge", "guide"] } }, select: { id: true, role: true } });
    return { a, fichiers };
  });
  if (!r) return null;
  const lire = async (role: string) => {
    const f = r.fichiers.find((x) => x.role === role);
    return f ? storage().get(cle(r.a.modeleId, f.id)) : undefined;
  };
  const [demo, vierge, guide] = await Promise.all([lire("demo"), lire("vierge"), lire("guide")]);
  if (!vierge) return null;
  return composerLivraison(r.a.titre, r.a.nomSalon, { ...(demo ? { demo } : {}), vierge, ...(guide ? { guide } : {}) });
}
