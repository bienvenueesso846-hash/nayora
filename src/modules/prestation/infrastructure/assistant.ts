import type { Prisma } from "@prisma/client";
import { generateJson } from "@/lib/ai/provider";
import { MAX_REPONSE, MAX_TOURS, consigneAide, consigneQuestions, lireQuestions, lireReponseAide, questionsRegles } from "../domain/assistant";
import { brouillonModifiable } from "../domain/statut";
import { avecClient } from "./acces";
import { vue, type Echange } from "./prestations";

/** Le modèle de langage reste éteint tant que le propriétaire ne l'a pas activé (ASSISTANT_IA=1) : aucune dépense surprise. */
export const iaActive = (): boolean => process.env.ASSISTANT_IA === "1";

export type ReponseAssistant =
  | { ok: true; questions: string[]; echanges: Echange[]; complet: boolean; ia: boolean; indisponible: boolean }
  | { ok: false; erreur: "introuvable" | "non_modifiable" };

/**
 * Questions à poser au client avant d'envoyer sa demande.
 * 1. Règles (gratuites) : ce qui manque dans le formulaire.
 * 2. Sinon, si activé, quelques questions de précision par le modèle — au plus MAX_TOURS fois par commande,
 *    et jamais deux fois de suite sans réponse du client.
 */
export async function questionsCommande(userId: string, id: string, reponse?: string): Promise<ReponseAssistant> {
  const r = await avecClient(userId, async (db) => {
    const l = await db.prestation.findFirst({ where: { id, userId } });
    const v = l ? vue(l) : null;
    if (!v) return { ok: false as const, erreur: "introuvable" as const };
    if (!brouillonModifiable(v.statut)) return { ok: false as const, erreur: "non_modifiable" as const };
    let echanges = v.echanges;
    const texte = (reponse ?? "").trim().slice(0, MAX_REPONSE);
    if (texte) echanges = [...echanges, { role: "client", texte, at: new Date().toISOString() }];
    return { ok: true as const, v, echanges, aAjoute: Boolean(texte) };
  });
  if (!r.ok) return r;

  const regles = questionsRegles(r.v.produit, r.v.brief);
  const sauver = (echanges: Echange[]) =>
    avecClient(userId, (db) => db.prestation.update({ where: { id }, data: { echanges: echanges as unknown as Prisma.InputJsonValue } }));

  if (regles.length > 0) {
    if (r.aAjoute) await sauver(r.echanges);
    return { ok: true, questions: regles, echanges: r.echanges, complet: false, ia: false, indisponible: false };
  }

  const dernier = r.echanges.at(-1);
  const tours = r.echanges.filter((e) => e.role === "assistant").length;
  if (dernier?.role === "assistant") {
    return { ok: true, questions: dernier.texte.split("\n"), echanges: r.echanges, complet: false, ia: true, indisponible: false };
  }
  if (!iaActive() || tours >= MAX_TOURS) {
    if (r.aAjoute) await sauver(r.echanges);
    return { ok: true, questions: [], echanges: r.echanges, complet: true, ia: false, indisponible: false };
  }

  try {
    const c = consigneQuestions(r.v.produit, r.v.brief, r.echanges);
    const sortie = await generateJson(c.system, c.user, { maxTokens: 500, temperature: 0.3, signal: AbortSignal.timeout(15_000) });
    const questions = lireQuestions(sortie.text);
    if (questions.length === 0) {
      if (r.aAjoute) await sauver(r.echanges);
      return { ok: true, questions: [], echanges: r.echanges, complet: true, ia: true, indisponible: false };
    }
    const echanges: Echange[] = [...r.echanges, { role: "assistant", texte: questions.join("\n"), at: new Date().toISOString() }];
    await sauver(echanges);
    return { ok: true, questions, echanges, complet: false, ia: true, indisponible: false };
  } catch (error) {
    console.error("[assistant] questions indisponibles", error);
    if (r.aAjoute) await sauver(r.echanges);
    return { ok: true, questions: [], echanges: r.echanges, complet: true, ia: false, indisponible: true };
  }
}

/** Réponse libre à une question de visiteur, uniquement si le FAQ ne suffit pas et que le modèle est activé. */
export async function repondreLibrement(question: string): Promise<string | null> {
  if (!iaActive()) return null;
  try {
    const c = consigneAide(question);
    const sortie = await generateJson(c.system, c.user, { maxTokens: 300, temperature: 0.2, signal: AbortSignal.timeout(12_000) });
    return lireReponseAide(sortie.text);
  } catch (error) {
    console.error("[assistant] aide indisponible", error);
    return null;
  }
}

