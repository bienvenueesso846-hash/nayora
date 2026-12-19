import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CommandeForm } from "@/components/commande/CommandeForm";
import { Haut } from "@/components/commande/Haut";
import { getSessionUser } from "@/lib/auth/session";
import { paiementOuvert } from "@/modules/commande/infrastructure/fedapay";
import { PRODUITS, estCommandable } from "@/modules/prestation/domain/catalogue";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { produit: string } }): Metadata {
  return { title: estCommandable(params.produit) ? PRODUITS[params.produit].nom : "Commander" };
}

export default async function ProduitPage({ params }: { params: { produit: string } }) {
  if (!estCommandable(params.produit)) notFound();
  const produit = params.produit;
  // Le compte d'abord : personne ne remplit un formulaire pour le perdre ensuite.
  const user = await getSessionUser();
  if (!user) redirect(`/inscription?next=${encodeURIComponent(`/commander/${produit}`)}`);
  const p = PRODUITS[produit];
  return (
    <main className="cmd">
      <Haut />
      <div className="corps">
        <p className="sur">Commande</p>
        <h1>{p.nom}</h1>
        <p className="chapo">{p.resume}</p>
        <CommandeForm produit={produit} prestation={null} paiementOuvert={paiementOuvert()} />
      </div>
    </main>
  );
}
