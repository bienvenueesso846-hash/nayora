import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Haut } from "@/components/commande/Haut";
import { PRODUITS } from "@/modules/prestation/domain/catalogue";
import { LIBELLES, STATUTS, estStatut } from "@/modules/prestation/domain/statut";
import { tableAbsente } from "@/modules/prestation/infrastructure/acces";
import { listerAdmin, type LigneAdmin } from "@/modules/prestation/infrastructure/admin";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Administration des commandes" };

export default async function AdminCommandes({ searchParams }: { searchParams: { statut?: string } }) {
  const a = await acteurCourant();
  if (!a) redirect("/connexion?next=%2Fadmin%2Fcommandes");
  if (!a.proprietaire) notFound();
  const filtre = estStatut(searchParams.statut) ? searchParams.statut : undefined;
  let liste: LigneAdmin[] = [];
  let activation = false;
  try {
    liste = await listerAdmin(a.proprietaire, filtre);
  } catch (error) {
    if (tableAbsente(error)) activation = true;
    else throw error;
  }
  return (
    <main className="cmd">
      <Haut />
      <div className="corps" style={{ maxWidth: 1100 }}>
        <p className="sur">Administration</p>
        <h1>Commandes</h1>
        {activation ? <p className="avis" data-ton="erreur">Les tables de commande n&apos;existent pas encore : la migration 20261218120000_prestations n&apos;est pas appliquée.</p> : null}
        <p className="petit">
          <Link href="/admin/commandes" className="lien">Toutes</Link>
          {STATUTS.map((s) => (<span key={s}> · <Link href={`/admin/commandes?statut=${s}`} className="lien">{LIBELLES[s]}</Link></span>))}
        </p>
        {liste.length === 0 && !activation ? <p className="chapo">Aucune commande{filtre ? ` « ${LIBELLES[filtre]} »` : ""}.</p> : (
          <table>
            <thead><tr><th>Client</th><th>Produit</th><th>Prix</th><th>Statut</th><th>Date</th></tr></thead>
            <tbody>
              {liste.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/admin/commandes/${c.id}`} className="lien">{c.client.nom ?? c.client.email}</Link><br /><span className="petit">{c.brief.marque}</span></td>
                  <td>{PRODUITS[c.produit].nom}</td>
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
