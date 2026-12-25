import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Haut } from "@/components/commande/Haut";
import { AdminModeles } from "@/components/modele/AdminModeles";
import { listerAdmin, type ModeleAdmin } from "@/modules/modele/infrastructure/modeles";
import { tableAbsente } from "@/modules/prestation/infrastructure/acces";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Administration des modèles" };

export default async function AdminModelesPage() {
  const a = await acteurCourant();
  if (!a) redirect("/connexion?next=%2Fadmin%2Fmodeles");
  if (!a.proprietaire) notFound();
  let liste: ModeleAdmin[] = [];
  let activation = false;
  try {
    liste = await listerAdmin(a.proprietaire);
  } catch (error) {
    if (tableAbsente(error)) activation = true;
    else throw error;
  }
  return (
    <main className="cmd">
      <Haut />
      <div className="corps" style={{ maxWidth: 900 }}>
        <p className="sur">Administration</p>
        <h1>Modèles</h1>
        <p className="petit"><Link href="/admin/commandes" className="lien">Commandes</Link> · <Link href="/modeles" className="lien">Voir le catalogue public</Link></p>
        {activation ? (
          <p className="avis" data-ton="erreur">Les tables des modèles n&apos;existent pas encore : la migration 20261224200000_modeles n&apos;est pas appliquée.</p>
        ) : (
          <AdminModeles modeles={liste} />
        )}
      </div>
    </main>
  );
}
