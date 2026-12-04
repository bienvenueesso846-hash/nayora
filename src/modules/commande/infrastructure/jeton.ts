/**
 * Résultat chiffré remis au navigateur avant paiement : illisible sans la clé
 * du serveur, et aucune table supplémentaire à créer.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { Contenu } from "@/modules/commande/domain/contenu";

export interface Scelle {
  readonly userId: string;
  readonly commandeId: string;
  readonly contenu: Contenu;
}

function cle(): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET manquante");
  return createHash("sha256").update(`creation:${secret}`).digest();
}

export function sceller(s: Scelle): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cle(), iv);
  const corps = Buffer.concat([c.update(JSON.stringify(s), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corps]).toString("base64url");
}

export function descellerOuNull(jeton: string): Scelle | null {
  try {
    const brut = Buffer.from(jeton, "base64url");
    const d = createDecipheriv("aes-256-gcm", cle(), brut.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(brut.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(brut.subarray(28)), d.final()]).toString("utf8")) as Scelle;
  } catch {
    return null;
  }
}
