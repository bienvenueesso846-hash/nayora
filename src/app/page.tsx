import Link from "next/link";
import { AideChat } from "@/components/commande/AideChat";
import { Haut } from "@/components/commande/Haut";
import { FAQ } from "@/modules/prestation/domain/assistant";
import { produitsListe } from "@/modules/prestation/domain/catalogue";

const ETAPES = [
  ["1", "Choisissez", "Un produit du catalogue, avec son prix affiché."],
  ["2", "Décrivez", "Votre besoin en quelques lignes, vos photos et textes à joindre. Un assistant vous pose une question si une information manque."],
  ["3", "Payez", "Sur le site, par FedaPay, avant le début de la fabrication."],
  ["4", "Téléchargez", "Votre création, fabriquée à la main, est déposée dans votre espace dès qu'elle est prête."],
] as const;

export default function HomePage() {
  return (
    <main className="cmd">
      <Haut />
      <div className="corps" style={{ maxWidth: 1000 }}>
        <p className="sur">NAYORA</p>
        <h1>Vos créations digitales, fabriquées sur commande</h1>
        <p className="chapo">Affiches, flyers, pages de vente, documents… Vous décrivez votre besoin sur le site, vous payez, et votre création est fabriquée à la main puis déposée pour vous, prête à télécharger.</p>
        <div className="actions"><Link href="/commander" className="btn">Voir le catalogue</Link></div>

        <h2>Comment ça marche</h2>
        <div className="grille">
          {ETAPES.map(([n, titre, texte]) => (
            <div key={n} className="carte"><span className="prix">{n}</span><b>{titre}</b><span>{texte}</span></div>
          ))}
        </div>

        <h2>Le catalogue</h2>
        <div className="grille">
          {produitsListe().map(({ id, produit }) => (
            <Link key={id} href={`/commander/${id}`} className="carte">
              <b>{produit.nom}</b>
              <span>{produit.resume}</span>
              <span className="prix">{produit.prixFcfa.toLocaleString("fr-FR")} FCFA</span>
            </Link>
          ))}
        </div>

        <h2>Questions fréquentes</h2>
        <AideChat faq={FAQ.map((f) => ({ question: f.question, reponse: f.reponse }))} />
      </div>
    </main>
  );
}
