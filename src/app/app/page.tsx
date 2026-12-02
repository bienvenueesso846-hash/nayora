import { redirect } from "next/navigation";
import { getSessionUser, listOrganizationsForUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/**
 * Aiguillage post-connexion : vers l'organisation de l'utilisateur, ou vers
 * l'onboarding s'il n'en a aucune (invitation en attente, compte importé).
 */
export default async function DispatchPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");

  const memberships = await listOrganizationsForUser(user.id);
  const first = memberships[0];
  if (!first) redirect("/onboarding");

  redirect(`/${first.organization.slug}`);
}
