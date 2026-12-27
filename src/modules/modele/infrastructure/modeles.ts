import { randomUUID } from "node:crypto";
import { basePrisma } from "@/lib/db/prisma";
import { storage } from "@/lib/storage";
import { avecProprietaire, type Contexte, type Db } from "@/modules/prestation/infrastructure/acces";
import {
  MAX_APERCUS,
  classerFichier,
  estAppareil,
  estContenu,
  estCouleur,
  pretAPublier,
  slugifier,
  type Appareil,
  type BilanPaquet,
  type Contenu,
  type Couleur,
  type RoleModele,
  type SaisieModele,
} from "../domain/modele";
import { lireZip, ZipInvalide } from "../domain/zip";

export interface ApercuVue {
  readonly id: string;
  readonly legende: string;
  readonly ordre: number;
}

export interface ModeleVue {
  readonly id: string;
  readonly slug: string;
  readonly titre: string;
  readonly description: string;
  readonly appareil: Appareil;
  readonly contenu: Contenu;
  readonly couleur: Couleur;
  readonly prixFcfa: number;
  readonly publie: boolean;
  readonly apercus: readonly ApercuVue[];
}

export interface ModeleAdmin extends ModeleVue {
  readonly fichiers: { readonly demo: boolean; readonly vierge: boolean; readonly guide: boolean; readonly apercus: number };
  readonly manques: readonly string[];
}

interface LigneFichier {
  readonly id: string;
  readonly role: string;
  readonly legende: string;
  readonly ordre: number;
}
interface LigneModele {
  readonly id: string;
  readonly slug: string;
  readonly titre: string;
  readonly description: string;
  readonly appareil: string;
  readonly contenu: string;
  readonly couleur: string;
  readonly prixFcfa: number;
  readonly publie: boolean;
  readonly fichiers: readonly LigneFichier[];
}

function vue(l: LigneModele): ModeleVue {
  return {
    id: l.id,
    slug: l.slug,
    titre: l.titre,
    description: l.description,
    appareil: estAppareil(l.appareil) ? l.appareil : "ordinateur",
    contenu: estContenu(l.contenu) ? l.contenu : "complet",
    couleur: estCouleur(l.couleur) ? l.couleur : "pastel",
    prixFcfa: l.prixFcfa,
    publie: l.publie,
    apercus: l.fichiers
      .filter((f) => f.role === "apercu")
      .sort((a, b) => a.ordre - b.ordre)
      .map((f) => ({ id: f.id, legende: f.legende, ordre: f.ordre })),
  };
}

function vueAdmin(l: LigneModele): ModeleAdmin {
  const v = vue(l);
  const a = (r: string) => l.fichiers.some((f) => f.role === r);
  const fichiers = { demo: a("demo"), vierge: a("vierge"), guide: a("guide"), apercus: v.apercus.length };
  return { ...v, fichiers, manques: pretAPublier(fichiers) };
}

const SELECT_FICHIER = { id: true, role: true, legende: true, ordre: true } as const;

/** Catalogue public : seuls les modèles publiés, avec leurs images d'aperçu. */
export async function listerPublies(): Promise<ModeleVue[]> {
  const l = await basePrisma.modele.findMany({
    where: { publie: true },
    orderBy: [{ ordre: "asc" }, { createdAt: "asc" }],
    include: { fichiers: { where: { role: "apercu" }, select: SELECT_FICHIER, orderBy: { ordre: "asc" } } },
  });
  return l.map(vue);
}

export async function listerAdmin(c: Contexte): Promise<ModeleAdmin[]> {
  if (!c.admin) return [];
  const l = await avecProprietaire(c.userId, (db) =>
    db.modele.findMany({ orderBy: [{ ordre: "asc" }, { createdAt: "asc" }], include: { fichiers: { select: SELECT_FICHIER, orderBy: { ordre: "asc" } } } }),
  );
  return l.map(vueAdmin);
}

export type Echec = { ok: false; erreur: string };

async function slugLibre(db: Db, titre: string): Promise<string> {
  const base = slugifier(titre);
  for (let n = 1; n < 50; n++) {
    const essai = n === 1 ? base : `${base}-${n}`;
    if (!(await db.modele.findUnique({ where: { slug: essai } }))) return essai;
  }
  return `${base}-${randomUUID().slice(0, 6)}`;
}

export async function creerModele(c: Contexte, s: SaisieModele): Promise<{ ok: true; id: string } | Echec> {
  if (!c.admin) return { ok: false, erreur: "interdit" };
  const id = await avecProprietaire(c.userId, async (db) => {
    const slug = await slugLibre(db, s.titre);
    const cree = await db.modele.create({
      data: { slug, titre: s.titre, description: s.description, appareil: s.appareil, contenu: s.contenu, couleur: s.couleur, prixFcfa: s.prixFcfa, publie: false },
    });
    return cree.id;
  });
  return { ok: true, id };
}

/** Modifie un modèle. Publier exige démo, vierge, guide et au moins un aperçu : jamais de vitrine vide. */
export async function modifierModele(c: Contexte, id: string, s: Partial<SaisieModele>): Promise<{ ok: true } | { ok: false; erreur: string; manques?: readonly string[] }> {
  if (!c.admin) return { ok: false, erreur: "interdit" };
  return avecProprietaire(c.userId, async (db) => {
    const l = await db.modele.findUnique({ where: { id }, include: { fichiers: { select: SELECT_FICHIER } } });
    if (!l) return { ok: false as const, erreur: "introuvable" };
    if (s.publie === true) {
      const manques = vueAdmin(l).manques;
      if (manques.length > 0) return { ok: false as const, erreur: "incomplet", manques };
    }
    await db.modele.update({ where: { id }, data: s });
    return { ok: true as const };
  });
}

export async function supprimerModele(c: Contexte, id: string): Promise<{ ok: true } | Echec> {
  if (!c.admin) return { ok: false, erreur: "interdit" };
  const r = await avecProprietaire(c.userId, (db) => db.modele.deleteMany({ where: { id } }));
  return r.count === 1 ? { ok: true } : { ok: false, erreur: "introuvable" };
}

export const cle = (modeleId: string, fichierId: string) => `modeles/${modeleId}/${fichierId}`;

/**
 * Reçoit le paquet ZIP d'un modèle et range chaque fichier d'après son nom
 * (demo.xlsx, vierge.xlsx, guide.pdf, apercu-01-….png). Un rôle présent dans le paquet remplace l'ancien.
 */
export async function recevoirPaquet(c: Contexte, modeleId: string, zip: Buffer): Promise<{ ok: true; bilan: BilanPaquet } | Echec> {
  if (!c.admin) return { ok: false, erreur: "interdit" };
  let entrees;
  try {
    entrees = lireZip(zip);
  } catch (error) {
    return { ok: false, erreur: error instanceof ZipInvalide ? `zip_${error.raison}` : "zip_illisible" };
  }
  const retenus: { role: RoleModele; ordre: number; legende: string; type: string; nom: string; donnees: Buffer }[] = [];
  const ignores: string[] = [];
  for (const e of entrees) {
    const k = classerFichier(e.nom);
    const nom = e.nom.split("/").pop() ?? e.nom;
    if (!k) {
      if (!/(^|\/)(__MACOSX|\.)/.test(e.nom)) ignores.push(nom);
      continue;
    }
    if (e.donnees.length === 0) {
      ignores.push(nom);
      continue;
    }
    retenus.push({ ...k, nom, donnees: e.donnees });
  }
  // Un seul fichier par rôle unique ; les aperçus sont limités.
  for (const r of ["demo", "vierge", "guide"] as const) if (retenus.filter((x) => x.role === r).length > 1) return { ok: false, erreur: `doublon_${r}` };
  const apercus = retenus.filter((x) => x.role === "apercu");
  if (apercus.length > MAX_APERCUS) return { ok: false, erreur: "trop_d_apercus" };
  if (retenus.length === 0) return { ok: false, erreur: "paquet_vide" };

  const existe = await avecProprietaire(c.userId, (db) => db.modele.findUnique({ where: { id: modeleId }, select: { id: true } }));
  if (!existe) return { ok: false, erreur: "introuvable" };

  const lignes = retenus.map((x) => ({ ...x, id: randomUUID() }));
  for (const l of lignes) {
    await storage().put({ key: cle(modeleId, l.id), body: l.donnees, contentType: "application/octet-stream", cacheControl: "private, no-store" });
  }
  const roles = Array.from(new Set(lignes.map((l) => l.role)));
  await avecProprietaire(c.userId, async (db) => {
    await db.modeleFichier.deleteMany({ where: { modeleId, role: { in: roles } } });
    await db.modeleFichier.createMany({
      data: lignes.map((l) => ({ id: l.id, modeleId, role: l.role, legende: l.legende, ordre: l.ordre, nom: l.nom, type: l.type, taille: l.donnees.length })),
    });
  });
  return {
    ok: true,
    bilan: { demo: roles.includes("demo"), vierge: roles.includes("vierge"), guide: roles.includes("guide"), apercus: apercus.length, ignores },
  };
}

export interface ImageServie {
  readonly cle: string;
  readonly type: string;
}

/** Image d'aperçu à servir : publique si le modèle est publié, sinon propriétaire seulement. */
export async function imageApercu(id: string, c: Contexte | null): Promise<ImageServie | null> {
  const f =
    c?.admin
      ? await avecProprietaire(c.userId, (db) => db.modeleFichier.findFirst({ where: { id, role: "apercu" }, include: { modele: { select: { publie: true } } } }))
      : await basePrisma.modeleFichier.findFirst({ where: { id, role: "apercu" }, include: { modele: { select: { publie: true } } } });
  if (!f) return null;
  if (!f.modele.publie && !c?.admin) return null;
  return { cle: cle(f.modeleId, f.id), type: f.type };
}
