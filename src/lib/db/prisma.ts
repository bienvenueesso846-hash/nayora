/**
 * Client Prisma durci.
 *
 * Trois responsabilités, et rien d'autre :
 *  1. Singleton en développement (sinon Next recharge le module et ouvre un
 *     pool par rechargement → "too many connections" en dix minutes).
 *  2. Injection et vérification du `organizationId` sur toutes les opérations
 *     des modèles multi-tenant.
 *  3. Ouverture d'un `SET LOCAL app.current_org_id` par transaction, pour que
 *     la RLS PostgreSQL s'applique réellement.
 *
 * Limite assumée : l'extension bloque la fuite *horizontale* (un tenant lit un
 * autre tenant). Elle ne remplace pas les guards de rôle, qui décident *qui*,
 * dans le tenant, a le droit d'agir.
 */

import { Prisma, PrismaClient } from "@prisma/client";
import { requireTenantContext, runWithTenant, type TenantContext } from "@/lib/db/tenant-context";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaTenant?: ReturnType<typeof createTenantClient>;
};

function createBaseClient(): PrismaClient {
  return new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? [{ emit: "event", level: "query" }, { emit: "event", level: "warn" }, "error"]
        : ["error"],
    errorFormat: "minimal",
  });
}

export const basePrisma: PrismaClient = globalForPrisma.prisma ?? createBaseClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = basePrisma;

/**
 * Modèles portant `organizationId`. Tout ajout ici doit être accompagné de la
 * policy RLS correspondante dans prisma/constraints.sql — sinon la protection
 * n'existe qu'à un seul niveau.
 */
const TENANT_MODELS = new Set<string>([
  "Membership",
  "Invitation",
  "Subscription",
  "UsageRecord",
  "ApiKey",
  "BrandKit",
  "Project",
  "Asset",
  "DocumentAnalysis",
  "AiJob",
  "QrCode",
  "Comment",
  "ExportJob",
  "AuditLog",
]);

/** Opérations dont le `where` doit être contraint au tenant. */
const WHERE_OPERATIONS = new Set<string>([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "update",
  "updateMany",
  "upsert",
  "delete",
  "deleteMany",
  "count",
  "aggregate",
  "groupBy",
]);

const READ_ONLY_OPERATIONS = new Set<string>([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
]);

type AnyArgs = Record<string, unknown>;

function withTenantWhere(model: string, args: AnyArgs, organizationId: string): AnyArgs {
  const where = (args.where as AnyArgs | undefined) ?? {};

  // Un filtre explicite sur une AUTRE organisation est une tentative de fuite
  // ou un bug : on échoue bruyamment plutôt que de renvoyer zéro ligne.
  const requested = where.organizationId;
  if (typeof requested === "string" && requested !== organizationId) {
    throw new Error(
      `Tentative d'accès cross-tenant sur ${model}: ${requested} ≠ ${organizationId}`,
    );
  }

  return { ...args, where: { ...where, organizationId } };
}

function withTenantData(model: string, args: AnyArgs, organizationId: string): AnyArgs {
  const data = args.data as AnyArgs | undefined;
  if (!data) return args;

  const provided = data.organizationId;
  if (typeof provided === "string" && provided !== organizationId) {
    throw new Error(
      `Création cross-tenant refusée sur ${model}: ${provided} ≠ ${organizationId}`,
    );
  }

  // `createMany` attend un tableau.
  if (Array.isArray(data)) {
    return {
      ...args,
      data: data.map((row) => ({ ...(row as AnyArgs), organizationId })),
    };
  }

  // Les écritures imbriquées (connect/create) restent de la responsabilité du
  // use-case : on ne réécrit pas un arbre de relation à la volée.
  return { ...args, data: { ...data, organizationId } };
}

function createTenantClient() {
  return basePrisma.$extends({
    name: "tenant-isolation",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!TENANT_MODELS.has(model)) {
            return query(args);
          }

          const context = requireTenantContext(`${model}.${operation}`);
          let nextArgs = args as AnyArgs;

          if (operation === "create") {
            nextArgs = withTenantData(model, nextArgs, context.organizationId);
          } else if (operation === "createMany") {
            nextArgs = withTenantData(model, nextArgs, context.organizationId);
          } else if (WHERE_OPERATIONS.has(operation)) {
            nextArgs = withTenantWhere(model, nextArgs, context.organizationId);
            if (operation === "upsert") {
              nextArgs = {
                ...nextArgs,
                create: {
                  ...((nextArgs.create as AnyArgs | undefined) ?? {}),
                  organizationId: context.organizationId,
                },
              };
            }
          } else if (!READ_ONLY_OPERATIONS.has(operation)) {
            // Opération inconnue sur un modèle tenant : on refuse par défaut.
            // Le défaut permissif est exactement ce qui produit les fuites.
            throw new Error(
              `Opération non couverte par l'isolation tenant : ${model}.${operation}`,
            );
          }

          return query(nextArgs);
        },
      },
    },
  });
}

export const prisma = globalForPrisma.prismaTenant ?? createTenantClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prismaTenant = prisma;

export type TenantClient = typeof prisma;

/**
 * Exécute un bloc dans une transaction où la RLS PostgreSQL est armée.
 *
 * `set_config(..., true)` est local à la transaction : avec un pool de
 * connexions, un `SET` global laisserait le tenant d'une requête fuiter vers
 * la suivante — la panne la plus difficile à diagnostiquer qui existe.
 */
export async function withTenant<T>(
  context: TenantContext,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options: { timeoutMs?: number; isolationLevel?: Prisma.TransactionIsolationLevel } = {},
): Promise<T> {
  return basePrisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_org_id', ${context.organizationId}, true)`;
      return runWithTenant(context, () => fn(tx));
    },
    {
      timeout: options.timeoutMs ?? 15_000,
      isolationLevel: options.isolationLevel,
    },
  );
}

/**
 * Lecture « pré-contexte » : résoudre à quelle organisation appartient un
 * utilisateur avant de connaître cette organisation.
 *
 * Cas d'usage unique et volontairement étroit : `requireProjectAccess` reçoit
 * un `projectId` et doit vérifier l'appartenance. Il ne peut pas poser
 * `app.current_org_id` puisqu'il ne le connaît pas encore — mais il connaît
 * l'utilisateur. La politique RLS de `projects` accepte donc une lecture
 * bornée aux organisations dont l'utilisateur est membre.
 *
 * Ce n'est pas un contournement : la portée reste déterminée par la base
 * (`memberships`), jamais par une valeur fournie par le client.
 */
export async function withUser<T>(
  userId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return basePrisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userId}, true)`;
    return fn(tx);
  });
}

/**
 * Connexion hors tenant (webhooks Stripe, jobs système, seed).
 * Volontairement nommée pour être repérable en revue de code.
 */
export function unsafeSystemClient(): PrismaClient {
  return basePrisma;
}
