import type { Metadata } from "next";
import Link from "next/link";
import { Haut } from "@/components/commande/Haut";
import { requireUser } from "@/lib/auth/session";
import { PRODUITS } from "@/modules/prestation/domain/catalogue";
import { LIBELLES } from "@/modules/prestation/domain/statut";
import { tableAbsente } from "@/modules/prestation/infrastructure/acces";
import { listerClient, type PrestationVue } from "@/modules/prestation/infrastructure/prestations";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mes commandes" };

export default async function CommandesPage() {
  const user = await requireUser("/connexion?next=%2Fcommandes");
  let liste: PrestationVue[] = [];
  let activation = false;
  try {
    liste = await listerClient(user.id);
  } catch (error) {
    if (tableAbsente(error)) activation = true;
    else throw error;
  }
  return (
    <main className="cmd">
      <Haut />
      <div className="corps">
        <p className="sur">Espace client</p>
        <h1>Mes commandes</h1>
        {activation ? <p className="avis" data-ton="attente">Le service de commande est en cours d&apos;activation. Revenez dans quelques instants.</p> : null}
        {liste.length === 0 && !activation ? (
          <p className="chapo">Vous n&apos;avez pas encore de commande. <Link href="/commander" className="lien">Voir le catalogue</Link></p>
        ) : (
          <table>
            <thead><tr><th>Commande</th><th>Prix</th><th>Statut</th><th>Date</th></tr></thead>
            <tbody>
              {liste.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/commandes/${c.id}`} className="lien">{PRODUITS[c.produit].nom}{c.brief.marque ? ` · ${c.brief.marque}` : ""}</Link></td>
                  <td>{c.prixFcfa.toLocaleString("fr-FR")} FCFA</td>
                  <td><span className="etat" data-s={c.statut}>{LIBELLES[c.statut]}</span></td>
                  <td>{c.createdAt.toLocaleDateString("fr-FR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}
