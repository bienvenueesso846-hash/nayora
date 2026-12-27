import type { Metadata } from "next";
import Link from "next/link";
import { Haut } from "@/components/commande/Haut";
import { requireUser } from "@/lib/auth/session";
import { listerAchats, type AchatVue } from "@/modules/modele/infrastructure/achats";
import { tableAbsente } from "@/modules/prestation/infrastructure/acces";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mes achats" };

export default async function AchatsPage() {
  const user = await requireUser("/connexion?next=%2Fachats");
  let liste: AchatVue[] = [];
  let activation = false;
  try {
    liste = await listerAchats(user.id);
  } catch (error) {
    if (tableAbsente(error)) activation = true;
    else throw error;
  }
  return (
    <main className="cmd">
      <Haut />
      <div className="corps">
        <p className="sur">Espace client</p>
        <h1>Mes achats</h1>
        {activation ? <p className="avis" data-ton="attente">La boutique est en cours d&apos;activation. Revenez dans quelques instants.</p> : null}
        {liste.length === 0 && !activation ? (
          <p className="chapo">Vous n&apos;avez encore rien acheté. <Link href="/modeles" className="lien">Voir les modèles</Link></p>
        ) : (
          <table>
            <thead><tr><th>Modèle</th><th>Commerce</th><th>Prix</th><th>État</th><th>Date</th></tr></thead>
            <tbody>
              {liste.map((a) => (
                <tr key={a.id}>
                  <td><Link href={`/achats/${a.id}`} className="lien">{a.titre}</Link></td>
                  <td>{a.nomSalon}</td>
                  <td>{a.prixFcfa.toLocaleString("fr-FR")} FCFA</td>
                  <td>{a.statut === "paye" ? "Payé · à télécharger" : "Paiement non terminé"}</td>
                  <td>{a.createdAt.toLocaleDateString("fr-FR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}
