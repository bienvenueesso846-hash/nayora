/**
 * Jeton d'accès aux publications protégées par mot de passe.
 *
 * Pourquoi un jeton signé plutôt qu'un cookie « oui » ? Parce qu'un cookie
 * booléen ne dit pas *à quelle publication* l'accès a été accordé : un lecteur
 * qui débloque le cahier A se retrouverait déverrouillé sur le cahier B.
 * Le jeton porte donc l'identifiant de la publication et sa version de
 * mot de passe — changer le mot de passe invalide les accès déjà distribués.
 *
 * Signature HMAC-SHA256, comparaison à temps constant, expiration explicite.
 * Aucune dépendance : `node:crypto` suffit et évite d'ajouter une surface.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

const TTL_MS = 1000 * 60 * 60 * 12;

export interface AccessClaim {
  readonly publicationId: string;
  /** Empreinte du mot de passe : invalide le jeton si le mot de passe change. */
  readonly passwordFingerprint: string;
  readonly expiresAt: number;
}

export class AccessTokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccessTokenError";
  }
}

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) {
    throw new AccessTokenError("AUTH_SECRET absent ou trop court (32 caractères minimum).");
  }
  return value;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

/** Empreinte non réversible, utilisée pour lier le jeton à un mot de passe précis. */
export function fingerprint(passwordHash: string): string {
  return createHmac("sha256", secret()).update(passwordHash).digest("base64url").slice(0, 16);
}

export function issueAccessToken(publicationId: string, passwordHash: string): string {
  const claim: AccessClaim = {
    publicationId,
    passwordFingerprint: fingerprint(passwordHash),
    expiresAt: Date.now() + TTL_MS,
  };
  const payload = Buffer.from(JSON.stringify(claim)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/**
 * Vérifie un jeton. Toute anomalie renvoie `null` : un lecteur non autorisé ne
 * doit pas pouvoir distinguer « jeton expiré » de « signature invalide ».
 */
export function readAccessToken(
  token: string | undefined,
  publicationId: string,
  passwordHash: string | null,
): AccessClaim | null {
  if (!token || !passwordHash) return null;

  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = Buffer.from(sign(payload));
  const provided = Buffer.from(signature);
  if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;

  let claim: AccessClaim;
  try {
    claim = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as AccessClaim;
  } catch {
    return null;
  }

  if (claim.publicationId !== publicationId) return null;
  if (claim.passwordFingerprint !== fingerprint(passwordHash)) return null;
  if (claim.expiresAt < Date.now()) return null;

  return claim;
}

export const ACCESS_COOKIE = "nayora_access";
export const ACCESS_TTL_SECONDS = TTL_MS / 1000;
