import Link from "next/link";
import { signOut } from "@/auth";
import { getSessionUser } from "@/lib/auth/session";
import { estAdmin } from "@/modules/prestation/domain/admin";
import { CSS } from "./styles";

/** Bandeau commun aux pages de commande. */
export async function Haut() {
  const user = await getSessionUser();
  async function deconnecter() {
    "use server";
    await signOut({ redirectTo: "/" });
  }
  return (
    <header className="haut">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <Link href="/" className="logo">NAYORA<i>✦</i></Link>
      <nav aria-label="Navigation">
        <Link href="/modeles">Modèles</Link>
        {user ? <Link href="/achats">Mes achats</Link> : null}
        {user ? <Link href="/commandes">Mes commandes</Link> : null}
        {user && estAdmin(user.email) ? <Link href="/admin/commandes">Administration</Link> : null}
        {user && estAdmin(user.email) ? <Link href="/admin/modeles">Modèles (admin)</Link> : null}
        {user ? (
          <form action={deconnecter}><button type="submit" className="lien">Se déconnecter</button></form>
        ) : (
          <Link href="/connexion">Connexion</Link>
        )}
      </nav>
    </header>
  );
}
