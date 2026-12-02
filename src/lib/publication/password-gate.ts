/**
 * Vérification du mot de passe d'une publication — côté serveur uniquement.
 *
 * `bcryptjs` compare en temps constant et supporte les empreintes déjà
 * produites ailleurs dans l'application (`bcryptjs` est la dépendance
 * existante, on n'introduit pas un second algorithme de hachage).
 */

import { compare } from "bcryptjs";
import { PrismaClient } from "@prisma/client";

export type GateOutcome =
  | { readonly status: "not_required" }
  | { readonly status: "granted" }
  | { readonly status: "required" }
  | { readonly status: "denied" };

/**
 * Un mot de passe erroné et une publication inexistante doivent produire la
 * même réponse : sinon le formulaire devient un oracle pour énumérer les
 * publications protégées.
 */
export async function checkPublicationPassword(
  prisma: PrismaClient,
  publicId: string,
  submitted: string | null,
  alreadyGranted: boolean,
): Promise<GateOutcome> {
  const publication = await prisma.publication.findUnique({
    where: { publicId },
    select: { visibility: true, passwordHash: true },
  });

  if (!publication) return { status: "denied" };
  if (publication.visibility !== "PASSWORD") return { status: "not_required" };
  if (!publication.passwordHash) return { status: "denied" };
  if (alreadyGranted) return { status: "granted" };
  if (submitted === null) return { status: "required" };

  const matches = await compare(submitted, publication.passwordHash);
  return matches ? { status: "granted" } : { status: "denied" };
}
