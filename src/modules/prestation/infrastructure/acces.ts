import type { Prisma } from "@prisma/client";
import { basePrisma, withUser } from "@/lib/db/prisma";

export type Db = Prisma.TransactionClient;

/** Accès d'un client : ne voit que ses prestations (RLS sur app.current_user_id). */
export function avecClient<T>(userId: string, fn: (db: Db) => Promise<T>): Promise<T> {
  return withUser(userId, fn);
}

/**
 * Accès du propriétaire : voit toutes les prestations. À n'appeler qu'APRÈS avoir vérifié
 * `estAdmin(email)` côté serveur ; le contexte `app.current_admin` ne se pose nulle part ailleurs.
 */
export function avecProprietaire<T>(userId: string, fn: (db: Db) => Promise<T>): Promise<T> {
  return basePrisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}, true)`;
    await tx.$executeRaw`SELECT set_config('app.current_admin', 'on', true)`;
    return fn(tx);
  });
}

/** Table absente (migration pas encore appliquée) : on le dit plutôt que de planter. */
export function tableAbsente(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2021";
}

/** Qui agit : un client (ses prestations) ou le propriétaire (toutes). */
export interface Contexte {
  readonly userId: string;
  readonly admin: boolean;
}

export function executer<T>(c: Contexte, fn: (db: Db) => Promise<T>): Promise<T> {
  return c.admin ? avecProprietaire(c.userId, fn) : avecClient(c.userId, fn);
}
