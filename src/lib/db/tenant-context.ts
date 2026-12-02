/**
 * Contexte tenant — porté par AsyncLocalStorage, pas par un paramètre.
 *
 * Pourquoi pas passer `organizationId` à chaque repository ? Parce qu'un seul
 * oubli, dans une seule méthode, suffit à fuiter les données d'un client chez
 * un autre. Ici, l'absence de contexte est une erreur, pas un `undefined`
 * silencieux qui produit `where: { organizationId: undefined }` — et donc
 * toutes les lignes de toutes les organisations.
 */

import { AsyncLocalStorage } from "node:async_hooks";

export type MembershipRole = "OWNER" | "ADMIN" | "EDITOR" | "REVIEWER" | "CLIENT";

export interface TenantContext {
  readonly organizationId: string;
  readonly userId: string;
  readonly role: MembershipRole;
  /** Traçabilité : corrèle les logs, l'audit et les erreurs Sentry. */
  readonly requestId: string;
}

const storage = new AsyncLocalStorage<TenantContext>();

export class TenantContextMissingError extends Error {
  constructor(operation: string) {
    super(
      `Aucun contexte tenant pour "${operation}". ` +
        `Toute requête doit passer par withTenant() ou requireTenantContext().`,
    );
    this.name = "TenantContextMissingError";
  }
}

export function runWithTenant<T>(context: TenantContext, fn: () => T): T {
  return storage.run(context, fn);
}

export function getTenantContext(): TenantContext | undefined {
  return storage.getStore();
}

export function requireTenantContext(operation = "query"): TenantContext {
  const context = storage.getStore();
  if (!context) throw new TenantContextMissingError(operation);
  return context;
}

/**
 * Hiérarchie de privilèges. Une comparaison de rôles par chaîne ("ADMIN" >
 * "EDITOR") est fausse dès qu'on ajoute un rôle : on explicite l'ordre.
 */
const ROLE_RANK: Readonly<Record<MembershipRole, number>> = {
  OWNER: 50,
  ADMIN: 40,
  EDITOR: 30,
  REVIEWER: 20,
  CLIENT: 10,
};

export function hasRole(role: MembershipRole, minimum: MembershipRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

export interface TenantCapabilities {
  readonly canEdit: boolean;
  readonly canPublish: boolean;
  readonly canInvite: boolean;
  readonly canBill: boolean;
  readonly canReview: boolean;
}

export function capabilitiesOf(role: MembershipRole): TenantCapabilities {
  return {
    canEdit: hasRole(role, "EDITOR"),
    canPublish: hasRole(role, "EDITOR"),
    canInvite: hasRole(role, "ADMIN"),
    canBill: role === "OWNER",
    canReview: hasRole(role, "REVIEWER"),
  };
}
