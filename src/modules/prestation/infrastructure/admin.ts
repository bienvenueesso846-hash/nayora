import { basePrisma } from "@/lib/db/prisma";
import { PRODUITS } from "../domain/catalogue";
import { estStatut, peutPasser, type Statut } from "../domain/statut";
import { executer, type Contexte } from "./acces";
import { prevenirLivraison } from "./notifications";
import { vue, type PrestationVue } from "./prestations";

export interface LigneAdmin extends PrestationVue {
  readonly client: { readonly email: string; readonly nom: string | null };
}

async function avecClients(lignes: PrestationVue[]): Promise<LigneAdmin[]> {
  const ids = Array.from(new Set(lignes.map((l) => l.userId)));
  const users = ids.length ? await basePrisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, email: true, name: true } }) : [];
  const parId = new Map(users.map((u) => [u.id, u]));
  return lignes.map((l) => {
    const u = parId.get(l.userId);
    return { ...l, client: { email: u?.email ?? "(compte supprimé)", nom: u?.name ?? null } };
  });
}

/** Toutes les prestations, les plus récentes d'abord. Réservé au contexte propriétaire. */
export async function listerAdmin(c: Contexte, statut?: Statut): Promise<LigneAdmin[]> {
  if (!c.admin) return [];
  const l = await executer(c, (db) => db.prestation.findMany({ where: statut ? { statut } : {}, orderBy: { createdAt: "desc" }, take: 200 }));
  return avecClients(l.map(vue).filter((v): v is PrestationVue => v !== null));
}

export async function lireAdmin(c: Contexte, id: string): Promise<LigneAdmin | null> {
  if (!c.admin) return null;
  const l = await executer(c, (db) => db.prestation.findFirst({ where: { id } }));
  const v = l ? vue(l) : null;
  if (!v) return null;
  return (await avecClients([v]))[0] ?? null;
}

export type ChangementResultat = { ok: true; emailEnvoye: boolean | null } | { ok: false; erreur: "interdit" | "introuvable" | "transition" | "aucune_livraison" };

/**
 * Fait avancer une commande. Passer à « livrée » exige au moins un fichier déposé :
 * le client ne doit jamais être prévenu d'une livraison vide.
 */
export async function changerStatut(c: Contexte, id: string, vers: Statut): Promise<ChangementResultat> {
  if (!c.admin) return { ok: false, erreur: "interdit" };
  const r = await executer(c, async (db) => {
    const l = await db.prestation.findFirst({ where: { id } });
    const v = l ? vue(l) : null;
    if (!v || !estStatut(vers)) return { ok: false as const, erreur: "introuvable" as const };
    if (!peutPasser(v.statut, vers)) return { ok: false as const, erreur: "transition" as const };
    if (vers === "livree") {
      const n = await db.fichier.count({ where: { prestationId: id, role: "livraison", complet: true } });
      if (n === 0) return { ok: false as const, erreur: "aucune_livraison" as const };
    }
    const maj = await db.prestation.updateMany({ where: { id, statut: v.statut }, data: vers === "livree" ? { statut: vers, livreeAt: new Date() } : { statut: vers } });
    return maj.count === 1 ? { ok: true as const, avant: v } : { ok: false as const, erreur: "transition" as const };
  });
  if (!r.ok) return r;
  let emailEnvoye: boolean | null = null;
  if (vers === "livree") {
    const u = await basePrisma.user.findUnique({ where: { id: r.avant.userId }, select: { email: true } });
    emailEnvoye = u ? await prevenirLivraison({ ...r.avant, statut: "livree" }, u.email) : false;
  }
  return { ok: true, emailEnvoye };
}

export const nomProduit = (c: PrestationVue) => PRODUITS[c.produit].nom;
