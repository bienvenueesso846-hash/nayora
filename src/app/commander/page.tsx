import type { Metadata } from "next";
import Link from "next/link";
import { Haut } from "@/components/commande/Haut";
import { produitsListe } from "@/modules/prestation/domain/catalogue";

export const metadata: Metadata = { title: "Commander" };

export default function CommanderPage() {
  return (
    <main className="cmd">
      <Haut />
      <div className="corps">
        <p className="sur">Catalogue</p>
        <h1>Choisissez ce que vous voulez commander</h1>
        <p className="chapo">Vous décrivez votre besoin, vous payez, puis votre création est fabriquée à la main et déposée ici, prête à télécharger.</p>
        <div className="grille">
          {produitsListe().map(({ id, produit }) => (
            <Link key={id} href={`/commander/${id}`} className="carte">
              <b>{produit.nom}</b>
              <span>{produit.resume}</span>
              <span className="prix">{produit.prixFcfa.toLocaleString("fr-FR")} FCFA</span>
              <span className="petit">Vous recevez : {produit.livrable}</span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
