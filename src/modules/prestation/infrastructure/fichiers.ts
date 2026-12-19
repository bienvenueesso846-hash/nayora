import { storage } from "@/lib/storage";
import {
  MAX_FICHIERS_CLIENT,
  TAILLE_MORCEAU,
  cleMorceau,
  nombreMorceaux,
  nomSur,
  tailleMax,
  typeAutorise,
  type RoleFichier,
} from "../domain/fichiers";
import { estStatut, livrableAccessible, type Statut } from "../domain/statut";
import { executer, type Contexte } from "./acces";

export type Echec = { ok: false; erreur: string };

export interface FichierVue {
  readonly id: string;
  readonly prestationId: string;
  readonly role: RoleFichier;
  readonly nom: string;
  readonly type: string;
  readonly taille: number;
  readonly parts: number;
  readonly complet: boolean;
}

const lireRole = (r: string): RoleFichier => (r === "livraison" ? "livraison" : "client");

const STATUTS_DEPOT: Record<RoleFichier, readonly Statut[]> = {
  client: ["brouillon", "a_payer", "payee", "en_cours"],
  livraison: ["payee", "en_cours", "livree"],
};

function fichierVue(f: { id: string; prestationId: string; role: string; nom: string; type: string; taille: number; parts: number; complet: boolean }): FichierVue {
  return { id: f.id, prestationId: f.prestationId, role: lireRole(f.role), nom: f.nom, type: f.type, taille: f.taille, parts: f.parts, complet: f.complet };
}

export async function listerFichiers(c: Contexte, prestationId: string): Promise<FichierVue[]> {
  const l = await executer(c, (db) => db.fichier.findMany({ where: { prestationId, complet: true }, orderBy: { createdAt: "asc" } }));
  return l.map(fichierVue);
}

/** Annonce un fichier ; le navigateur envoie ensuite ses morceaux un par un. */
export async function declarerFichier(
  c: Contexte,
  prestationId: string,
  role: RoleFichier,
  f: { nom: string; type: string; taille: number },
): Promise<{ ok: true; id: string; parts: number } | Echec> {
  if (role === "livraison" && !c.admin) return { ok: false, erreur: "interdit" };
  if (!Number.isInteger(f.taille) || f.taille <= 0) return { ok: false, erreur: "fichier_vide" };
  if (f.taille > tailleMax(role)) return { ok: false, erreur: "trop_gros" };
  if (!typeAutorise(role, f.type)) return { ok: false, erreur: "type_refuse" };

  return executer(c, async (db) => {
    const p = await db.prestation.findFirst({ where: c.admin ? { id: prestationId } : { id: prestationId, userId: c.userId } });
    if (!p || !estStatut(p.statut)) return { ok: false as const, erreur: "introuvable" };
    if (!STATUTS_DEPOT[role].includes(p.statut)) return { ok: false as const, erreur: "depot_ferme" };
    if (role === "client") {
      const n = await db.fichier.count({ where: { prestationId, role: "client" } });
      if (n >= MAX_FICHIERS_CLIENT) return { ok: false as const, erreur: "trop_de_fichiers" };
    }
    const parts = nombreMorceaux(f.taille);
    const cree = await db.fichier.create({ data: { prestationId, role, nom: nomSur(f.nom), type: f.type, taille: f.taille, parts } });
    return { ok: true as const, id: cree.id, parts };
  });
}

/** Reçoit un morceau. Taille vérifiée au octet près : rien de plus gros que ce qui a été annoncé. */
export async function ecrireMorceau(c: Contexte, prestationId: string, fichierId: string, n: number, corps: Buffer): Promise<{ ok: true } | Echec> {
  const f = await executer(c, (db) =>
    db.fichier.findFirst({ where: { id: fichierId, prestationId, complet: false, ...(c.admin ? {} : { prestation: { userId: c.userId } }) } }),
  );
  if (!f) return { ok: false, erreur: "introuvable" };
  const role = lireRole(f.role);
  if (role === "livraison" && !c.admin) return { ok: false, erreur: "interdit" };
  if (!Number.isInteger(n) || n < 0 || n >= f.parts) return { ok: false, erreur: "morceau_invalide" };
  const attendu = n < f.parts - 1 ? TAILLE_MORCEAU : f.taille - (f.parts - 1) * TAILLE_MORCEAU;
  if (corps.length !== attendu) return { ok: false, erreur: "taille_morceau" };
  await storage().put({ key: cleMorceau(prestationId, fichierId, n), body: corps, contentType: "application/octet-stream", cacheControl: "private, no-store" });
  return { ok: true };
}

export async function terminerFichier(c: Contexte, prestationId: string, fichierId: string): Promise<{ ok: true } | Echec> {
  const r = await executer(c, (db) =>
    db.fichier.updateMany({ where: { id: fichierId, prestationId, ...(c.admin ? {} : { prestation: { userId: c.userId } }) }, data: { complet: true } }),
  );
  return r.count === 1 ? { ok: true } : { ok: false, erreur: "introuvable" };
}

export async function supprimerFichier(c: Contexte, prestationId: string, fichierId: string): Promise<{ ok: true } | Echec> {
  return executer(c, async (db) => {
    const f = await db.fichier.findFirst({ where: { id: fichierId, prestationId, ...(c.admin ? {} : { prestation: { userId: c.userId } }) }, include: { prestation: true } });
    if (!f) return { ok: false as const, erreur: "introuvable" };
    const role = lireRole(f.role);
    if (role === "livraison" && !c.admin) return { ok: false as const, erreur: "interdit" };
    if (role === "client" && !c.admin && f.prestation.statut !== "brouillon" && f.prestation.statut !== "a_payer") return { ok: false as const, erreur: "non_modifiable" };
    await db.fichier.delete({ where: { id: fichierId } });
    return { ok: true as const };
  });
}

/** Fichier téléchargeable par ce contexte ? (livraison : seulement payée ET livrée, côté client.) */
export async function fichierPourTelechargement(c: Contexte, prestationId: string, fichierId: string): Promise<FichierVue | null> {
  const f = await executer(c, (db) =>
    db.fichier.findFirst({ where: { id: fichierId, prestationId, complet: true, ...(c.admin ? {} : { prestation: { userId: c.userId } }) }, include: { prestation: true } }),
  );
  if (!f) return null;
  if (!c.admin && lireRole(f.role) === "livraison") {
    if (!estStatut(f.prestation.statut) || !livrableAccessible(f.prestation.statut)) return null;
  }
  return fichierVue(f);
}

/** Flux du fichier recollé morceau par morceau (un seul morceau en mémoire à la fois). */
export function fluxFichier(f: FichierVue): ReadableStream<Uint8Array> {
  let i = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (i >= f.parts) {
        controller.close();
        return;
      }
      try {
        const morceau = await storage().get(cleMorceau(f.prestationId, f.id, i));
        i += 1;
        controller.enqueue(new Uint8Array(morceau));
      } catch (error) {
        controller.error(error);
      }
    },
  });
}
