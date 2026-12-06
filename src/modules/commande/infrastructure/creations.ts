import { withUser } from "@/lib/db/prisma";
import { generateJson, LlmRequestError } from "@/lib/ai/provider";
import { consigne, normaliser, type Contenu } from "@/modules/commande/domain/contenu";
import { PLANS, type Brief } from "@/modules/commande/domain/offre";
import { archiver, modelesRecents } from "./archive";
import { sceller } from "./jeton";
import { choisirModele, graineModele } from "@/modules/commande/domain/style";
import { randomInt } from "node:crypto";
import { COMMANDE_TEST } from "@/modules/commande/domain/testeur";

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

export async function creerContenu(userId: string, brief: Brief, testeur = false): Promise<{ id: string | null; jeton: string; contenu: Contenu; ouvert: boolean }> {
  // Un testeur ne consomme aucun crédit et n'écrit aucune commande.
  const reservation = testeur ? { id: COMMANDE_TEST, payee: true } : await reserver(userId, brief.plan);
  try {
    // Formats longs : beaucoup de texte à produire, donc une limite de sortie plus large.
    const long = ["magazine", "document", "brochure", "pageVente"].includes(brief.format);
    const demande = (rappel: string, temperature: number) =>
      generateJson(consigne(brief.format) + rappel, `Marque : ${brief.marque}\n\nTexte du client :\n${brief.contenu}`, {
        maxTokens: long ? 14_000 : 6000,
        temperature,
        signal: AbortSignal.timeout(50_000),
      });
    // Un refus 400 (JSON coupé ou invalide) se corrige souvent en réessayant, plus sobrement.
    const reponse = await demande("", 0.6).catch((e: unknown) => {
      if (e instanceof LlmRequestError && e.status === 400) return demande("\nSois plus concis : réponds avec un JSON complet et valide, sans texte autour.", 0.3);
      throw e;
    });
    // Le système choisit seul le design : un modèle que les derniers clients de ce type n'ont pas eu.
    const modele = choisirModele(await modelesRecents(brief.format), randomInt(0, 1_000_000));
    const contenu = { ...normaliser(JSON.parse(reponse.text)), graine: graineModele(modele) };
    const id = await archiver(userId, reservation.id, brief, contenu);
    return { id, contenu, ouvert: reservation.payee, jeton: sceller({ userId, commandeId: reservation.id, contenu }) };
  } catch (error) {
    if (!testeur) await rendreCredit(userId, reservation);
    throw error;
  }
}

/** Un crédit payé disponible, ou l'unique brouillon encore libre. */
export async function peutGenerer(userId: string, plan: Brief["plan"], testeur = false): Promise<boolean> {
  if (testeur) return true;
  const commandes = await withUser(userId, (db) => db.commande.findMany({ where: { userId, plan } }));
  if (commandes.some((c) => c.payee && c.utilisees < PLANS[plan].creations)) return true;
  return !commandes.some((c) => !c.payee && c.brouillon);
}

export async function estPayee(userId: string, commandeId: string, testeur = false): Promise<boolean> {
  // Le droit de test est revérifié à chaque ouverture : retirer l'adresse le retire.
  if (commandeId === COMMANDE_TEST) return testeur;
  const c = await withUser(userId, (db) => db.commande.findFirst({ where: { id: commandeId, userId, payee: true } }));
  return Boolean(c);
}
