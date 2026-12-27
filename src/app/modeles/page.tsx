import type { Metadata } from "next";
import { Haut } from "@/components/commande/Haut";
import { CatalogueModeles } from "@/components/modele/CatalogueModeles";
import { paiementOuvert } from "@/modules/commande/infrastructure/fedapay";
import { listerPublies, type ModeleVue } from "@/modules/modele/infrastructure/modeles";
import { tableAbsente } from "@/modules/prestation/infrastructure/acces";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modèles de gestion pour votre commerce" };

export default async function ModelesPage({ searchParams }: { searchParams: { m?: string } }) {
  let modeles: ModeleVue[] = [];
  let activation = false;
  try {
    modeles = await listerPublies();
  } catch (error) {
    if (tableAbsente(error)) activation = true;
    else throw error;
  }
  return (
    <main className="cmd">
      <Haut />
      <div className="corps" style={{ maxWidth: 1100 }}>
        <p className="sur">Modèles</p>
        <h1>Sachez en 2 minutes par jour si vous gagnez de l&apos;argent</h1>
        <p className="chapo">Des modèles prêts à l&apos;emploi pour Excel et Google Sheets : ventes, stock, achats, clients, dépenses. Vous notez une fois, tout se calcule et se dessine tout seul. Cliquez sur un modèle pour voir sa démo.</p>
        {activation ? <p className="avis" data-ton="attente">La boutique de modèles est en cours d&apos;activation.</p> : null}
        {!activation && modeles.length === 0 ? <p className="avis" data-ton="attente">Les premiers modèles arrivent bientôt.</p> : null}
        {modeles.length > 0 ? <CatalogueModeles modeles={modeles} initial={searchParams.m} paiementOuvert={paiementOuvert()} /> : null}
      </div>
    </main>
  );
}
