/**
 * Conservation des créations. Tant que la table n'existe pas, l'enregistrement
 * échoue sans bloquer la création : le client garde sa copie locale.
 */
import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { basePrisma, withUser } from "@/lib/db/prisma";
import type { Contenu } from "@/modules/commande/domain/contenu";
import { NB_MODELES, modeleDe } from "@/modules/commande/domain/style";
import type { Brief } from "@/modules/commande/domain/offre";

export async function archiver(userId: string, commandeId: string, brief: Brief, contenu: Contenu): Promise<string | null> {
  const id = randomBytes(12).toString("base64url");
  try {
    await withUser(userId, (db) =>
      db.creation.create({
        data: { id, userId, commandeId, brief: { ...brief, contenu: "" }, contenu: contenu as unknown as Prisma.InputJsonValue },
      }),
    );
    return id;
  } catch (error) {
    console.error("[archive] enregistrement impossible", error);
    return null;
  }
}

/** Modèles des créations récentes de ce type (tous clients), de la plus récente à la plus ancienne. */
export async function modelesRecents(format: string): Promise<number[]> {
  try {
    const lignes = await basePrisma.creation.findMany({
      where: { brief: { path: ["format"], equals: format } },
      orderBy: { createdAt: "desc" },
      take: NB_MODELES - 1,
      select: { contenu: true },
    });
    return lignes.map((l) => modeleDe((l.contenu as { graine?: number } | null)?.graine ?? 0)).filter((n): n is number => n !== null);
  } catch (error) {
    console.error("[archive] modèles récents illisibles", error);
    return [];
  }
}

export function lister(userId: string) {
  return withUser(userId, (db) =>
    db.creation.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, brief: true, contenu: true, createdAt: true },
    }),
  );
}

export function trouver(userId: string, id: string) {
  return withUser(userId, (db) => db.creation.findFirst({ where: { id, userId } }));
}

export function modifier(userId: string, id: string, data: { photos?: string[]; publie?: boolean; contenu?: Prisma.InputJsonValue }) {
  return withUser(userId, (db) => db.creation.updateMany({ where: { id, userId }, data }));
}

export function trouverPubliee(id: string) {
  return basePrisma.creation.findFirst({ where: { id, publie: true } });
}
