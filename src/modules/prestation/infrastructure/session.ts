import { getSessionUser, type SessionUser } from "@/lib/auth/session";
import { estAdmin } from "../domain/admin";
import type { Contexte } from "./acces";

export interface Acteur {
  readonly user: SessionUser;
  readonly estAdmin: boolean;
  /** Contexte « client » : ne voit que ses propres prestations, même pour le propriétaire. */
  readonly client: Contexte;
  /** Contexte « propriétaire » : toutes les prestations ; null si l'utilisateur n'est pas administrateur. */
  readonly proprietaire: Contexte | null;
}

export async function acteurCourant(): Promise<Acteur | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const admin = estAdmin(user.email);
  return {
    user,
    estAdmin: admin,
    client: { userId: user.id, admin: false },
    proprietaire: admin ? { userId: user.id, admin: true } : null,
  };
}
